import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq, desc, and, count, lt } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '../../db/drizzle.module';
import {
  agentExportJobs,
  agentWorkflows,
  workflowNodes,
  workflowEdges,
  agents,
  systemNodeTypes,
} from '../../db/schema';
import { CreateExportDto } from './dto';
import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';

// Slugify helper function
function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 50);
}

@Injectable()
export class ExportService {
  private readonly aiRuntimeUrl: string;
  private readonly exportTtlHours: number;

  constructor(
    @Inject(DRIZZLE) private db: DrizzleDB,
    private configService: ConfigService,
  ) {
    this.aiRuntimeUrl = this.configService.get<string>('AI_RUNTIME_URL', 'http://localhost:8000');
    this.exportTtlHours = this.configService.get<number>('EXPORT_TTL_HOURS', 24);
  }

  /**
   * Initiate an export job for an agent
   */
  async createExportJob(
    agentId: string,
    dto: CreateExportDto,
    userId: string,
  ): Promise<any> {
    // Get agent details
    const [agent] = await this.db
      .select({
        id: agents.id,
        name: agents.name,
        activeWorkflowId: agents.activeWorkflowId,
      })
      .from(agents)
      .where(eq(agents.id, agentId))
      .limit(1);

    if (!agent) {
      throw new NotFoundException(`Agent with ID ${agentId} not found`);
    }

    // Determine which workflow to export
    const workflowIdToExport = dto.workflowId || agent.activeWorkflowId;

    if (!workflowIdToExport) {
      throw new BadRequestException(
        'No workflow specified and agent does not have an active workflow. Please select a workflow to export.',
      );
    }

    // Get the workflow
    const [workflow] = await this.db
      .select()
      .from(agentWorkflows)
      .where(eq(agentWorkflows.id, workflowIdToExport))
      .limit(1);

    if (!workflow) {
      throw new NotFoundException(
        `Workflow with ID ${workflowIdToExport} not found`,
      );
    }

    // Verify the workflow belongs to this agent
    if (workflow.agentId !== agentId) {
      throw new BadRequestException(
        'The specified workflow does not belong to this agent',
      );
    }

    // Generate agent name and slug
    const agentName = dto.agentName || agent.name;
    const agentSlug = slugify(agentName);

    // Calculate expiry time
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + this.exportTtlHours);

    // Create export job record
    const [exportJob] = await this.db
      .insert(agentExportJobs)
      .values({
        agentId,
        workflowId: workflow.id,
        status: 'pending',
        agentName,
        agentSlug,
        exportVersion: dto.exportVersion || '1.0.0',
        exportOptions: {
          includeTests: dto.includeTests || false,
          validateStrict: dto.validateStrict || false,
        },
        progress: 0,
        currentStep: 'Initializing export...',
        expiresAt,
        createdBy: userId,
      })
      .returning();

    // Trigger async export generation
    this.triggerExportGeneration(exportJob.id).catch((error) => {
      console.error('Failed to trigger export generation:', error);
      // Update job status to failed
      this.updateJobStatus(exportJob.id, 'failed', {
        errorMessage: error.message || 'Failed to start export generation',
        errorStack: error.stack,
      });
    });

    return this.formatExportJob(exportJob);
  }

  /**
   * Get export job status
   */
  async getExportJob(jobId: string): Promise<any> {
    const [job] = await this.db
      .select()
      .from(agentExportJobs)
      .where(eq(agentExportJobs.id, jobId))
      .limit(1);

    if (!job) {
      throw new NotFoundException(`Export job with ID ${jobId} not found`);
    }

    const result = this.formatExportJob(job);

    // Add download URL if completed
    if (job.status === 'completed' && job.filePath) {
      result.downloadUrl = `/api/export/jobs/${jobId}/download`;
    }

    return result;
  }

  /**
   * List export jobs for an agent
   */
  async listExportJobs(
    agentId: string,
    query?: { page?: number; limit?: number; status?: string },
  ): Promise<{ data: any[]; total: number; page: number; limit: number }> {
    const page = query?.page || 1;
    const limit = query?.limit || 20;
    const offset = (page - 1) * limit;

    const conditions = [eq(agentExportJobs.agentId, agentId)];

    if (query?.status) {
      conditions.push(eq(agentExportJobs.status, query.status as any));
    }

    const whereClause = and(...conditions);

    const jobs = await this.db
      .select()
      .from(agentExportJobs)
      .where(whereClause)
      .orderBy(desc(agentExportJobs.createdAt))
      .limit(limit)
      .offset(offset);

    const [totalResult] = await this.db
      .select({ count: count() })
      .from(agentExportJobs)
      .where(whereClause);

    return {
      data: jobs.map((job) => this.formatExportJob(job)),
      total: Number(totalResult?.count || 0),
      page,
      limit,
    };
  }

  /**
   * Get download stream for a completed export
   */
  async getDownloadStream(jobId: string): Promise<{
    stream: fs.ReadStream;
    fileName: string;
    fileSize: number;
  }> {
    const [job] = await this.db
      .select()
      .from(agentExportJobs)
      .where(eq(agentExportJobs.id, jobId))
      .limit(1);

    if (!job) {
      throw new NotFoundException(`Export job with ID ${jobId} not found`);
    }

    if (job.status !== 'completed') {
      throw new BadRequestException(
        `Export is not ready for download. Status: ${job.status}`,
      );
    }

    if (!job.filePath) {
      throw new BadRequestException('Export file path not found');
    }

    // Check if expired
    if (job.expiresAt && new Date(job.expiresAt) < new Date()) {
      await this.updateJobStatus(jobId, 'expired');
      throw new BadRequestException('Export download has expired');
    }

    // Check if file exists
    if (!fs.existsSync(job.filePath)) {
      throw new NotFoundException('Export file not found on server');
    }

    // Increment download count
    await this.db
      .update(agentExportJobs)
      .set({
        downloadCount: (job.downloadCount || 0) + 1,
        updatedAt: new Date(),
      })
      .where(eq(agentExportJobs.id, jobId));

    const fileName = `${job.agentSlug}-v${job.exportVersion}.zip`;
    const fileSize = job.fileSize || fs.statSync(job.filePath).size;

    return {
      stream: fs.createReadStream(job.filePath),
      fileName,
      fileSize,
    };
  }

  /**
   * Cleanup export after download (call from controller after stream completes)
   */
  async cleanupAfterDownload(jobId: string): Promise<void> {
    const [job] = await this.db
      .select({ filePath: agentExportJobs.filePath })
      .from(agentExportJobs)
      .where(eq(agentExportJobs.id, jobId))
      .limit(1);

    if (job?.filePath && fs.existsSync(job.filePath)) {
      try {
        // Delete the zip file
        fs.unlinkSync(job.filePath);

        // Delete the directory if it exists and is empty
        const dirPath = path.dirname(job.filePath);
        if (fs.existsSync(dirPath)) {
          const files = fs.readdirSync(dirPath);
          if (files.length === 0) {
            fs.rmdirSync(dirPath);
          }
        }

        // Update job status
        await this.db
          .update(agentExportJobs)
          .set({
            filePath: null,
            status: 'expired',
            updatedAt: new Date(),
          })
          .where(eq(agentExportJobs.id, jobId));
      } catch (error) {
        console.error('Failed to cleanup export file:', error);
      }
    }
  }

  /**
   * Cleanup expired exports (call from scheduled job)
   */
  async cleanupExpiredExports(): Promise<number> {
    const now = new Date();

    // Get expired jobs with files
    const expiredJobs = await this.db
      .select({
        id: agentExportJobs.id,
        filePath: agentExportJobs.filePath,
      })
      .from(agentExportJobs)
      .where(
        and(
          lt(agentExportJobs.expiresAt, now),
          eq(agentExportJobs.status, 'completed'),
        ),
      );

    let cleanedCount = 0;

    for (const job of expiredJobs) {
      if (job.filePath && fs.existsSync(job.filePath)) {
        try {
          fs.unlinkSync(job.filePath);

          const dirPath = path.dirname(job.filePath);
          if (fs.existsSync(dirPath)) {
            const files = fs.readdirSync(dirPath);
            if (files.length === 0) {
              fs.rmdirSync(dirPath);
            }
          }
        } catch (error) {
          console.error(`Failed to cleanup export ${job.id}:`, error);
        }
      }

      await this.db
        .update(agentExportJobs)
        .set({
          status: 'expired',
          filePath: null,
          updatedAt: new Date(),
        })
        .where(eq(agentExportJobs.id, job.id));

      cleanedCount++;
    }

    return cleanedCount;
  }

  /**
   * Get workflow data for export (used by Python generator)
   */
  async getWorkflowExportData(jobId: string): Promise<any> {
    const [job] = await this.db
      .select()
      .from(agentExportJobs)
      .where(eq(agentExportJobs.id, jobId))
      .limit(1);

    if (!job) {
      throw new NotFoundException(`Export job with ID ${jobId} not found`);
    }

    // Get workflow with nodes and edges
    const [workflow] = await this.db
      .select()
      .from(agentWorkflows)
      .where(eq(agentWorkflows.id, job.workflowId))
      .limit(1);

    if (!workflow) {
      throw new NotFoundException('Workflow not found');
    }

    const nodes = await this.db
      .select()
      .from(workflowNodes)
      .where(eq(workflowNodes.workflowId, job.workflowId));

    const edges = await this.db
      .select()
      .from(workflowEdges)
      .where(eq(workflowEdges.workflowId, job.workflowId));

    // Get node type definitions
    const nodeTypes = nodes.map((n) => n.nodeType);
    const uniqueNodeTypes = [...new Set(nodeTypes)];

    const nodeTypeDefinitions = await this.db
      .select()
      .from(systemNodeTypes)
      .where(
        uniqueNodeTypes.length > 0
          ? eq(systemNodeTypes.nodeType, uniqueNodeTypes[0]) // Will need to use inArray for multiple
          : undefined,
      );

    // Get agent details
    const [agent] = await this.db
      .select({
        id: agents.id,
        name: agents.name,
        llmProvider: agents.llmProvider,
        llmModel: agents.llmModel,
        llmTemperature: agents.llmTemperature,
        systemPromptOverride: agents.systemPromptOverride,
      })
      .from(agents)
      .where(eq(agents.id, job.agentId))
      .limit(1);

    return {
      job: {
        id: job.id,
        agentName: job.agentName,
        agentSlug: job.agentSlug,
        exportVersion: job.exportVersion,
        exportOptions: job.exportOptions,
      },
      agent: {
        id: agent.id,
        name: agent.name,
        llmProvider: agent.llmProvider,
        llmModel: agent.llmModel,
        llmTemperature: agent.llmTemperature,
        systemPromptOverride: agent.systemPromptOverride,
      },
      workflow: {
        id: workflow.id,
        name: workflow.name,
        entryNodeId: workflow.entryNodeId,
        settings: workflow.settings,
      },
      nodes: nodes.map((node) => ({
        id: node.id,
        nodeKey: node.nodeKey,
        nodeType: node.nodeType,
        displayName: node.displayName,
        description: node.description,
        config: node.config,
        inputTemplate: node.inputTemplate,
        outputTemplate: node.outputTemplate,
        promptOverride: node.promptOverride,
        promptVariables: node.promptVariables,
        timeoutMs: node.timeoutMs,
        retryCount: node.retryCount,
        retryDelayMs: node.retryDelayMs,
        isEnabled: node.isEnabled,
      })),
      edges: edges.map((edge) => ({
        id: edge.id,
        sourceNodeId: edge.sourceNodeId,
        targetNodeId: edge.targetNodeId,
        sourcePort: edge.sourcePort,
        targetPort: edge.targetPort,
        edgeType: edge.edgeType,
        condition: edge.condition,
        priority: edge.priority,
        label: edge.label,
      })),
      nodeTypeDefinitions,
    };
  }

  /**
   * Update job progress (called by Python generator via API)
   */
  async updateJobProgress(
    jobId: string,
    progress: number,
    currentStep: string,
    additionalData?: Partial<{
      exportedNodes: number;
      exportedPrompts: number;
      unsupportedNodes: any[];
      warnings: any[];
      validationResult: any;
    }>,
  ): Promise<void> {
    const updateData: any = {
      progress,
      currentStep,
      updatedAt: new Date(),
    };

    if (additionalData?.exportedNodes !== undefined) {
      updateData.exportedNodes = additionalData.exportedNodes;
    }
    if (additionalData?.exportedPrompts !== undefined) {
      updateData.exportedPrompts = additionalData.exportedPrompts;
    }
    if (additionalData?.unsupportedNodes !== undefined) {
      updateData.unsupportedNodes = additionalData.unsupportedNodes;
    }
    if (additionalData?.warnings !== undefined) {
      updateData.warnings = additionalData.warnings;
    }
    if (additionalData?.validationResult !== undefined) {
      updateData.validationResult = additionalData.validationResult;
    }

    await this.db
      .update(agentExportJobs)
      .set(updateData)
      .where(eq(agentExportJobs.id, jobId));
  }

  /**
   * Mark job as completed (called by Python generator)
   */
  async completeJob(
    jobId: string,
    filePath: string,
    fileSize: number,
  ): Promise<void> {
    await this.db
      .update(agentExportJobs)
      .set({
        status: 'completed',
        progress: 100,
        currentStep: 'Export completed',
        filePath,
        fileSize,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(agentExportJobs.id, jobId));
  }

  /**
   * Mark job as failed (called by Python generator)
   */
  async failJob(jobId: string, errorMessage: string, errorStack?: string): Promise<void> {
    await this.db
      .update(agentExportJobs)
      .set({
        status: 'failed',
        currentStep: 'Export failed',
        errorMessage,
        errorStack,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(agentExportJobs.id, jobId));
  }

  // ============================================
  // PRIVATE METHODS
  // ============================================

  private async triggerExportGeneration(jobId: string): Promise<void> {
    // Update status to processing
    await this.db
      .update(agentExportJobs)
      .set({
        status: 'processing',
        startedAt: new Date(),
        currentStep: 'Fetching workflow data...',
        updatedAt: new Date(),
      })
      .where(eq(agentExportJobs.id, jobId));

    // Call Python ai-runtime export endpoint
    try {
      await axios.post(
        `${this.aiRuntimeUrl}/api/export/generate`,
        { jobId },
        {
          headers: {
            'Content-Type': 'application/json',
          },
          timeout: 5000, // 5 second timeout for triggering (not waiting for completion)
        },
      );
    } catch (error) {
      // If AI runtime is not available, the job will remain in processing
      // The Python service can pick it up later or we can retry
      console.error('Failed to trigger export in ai-runtime:', error.message);

      // Don't fail immediately - let the job stay in processing
      // A background job can retry or timeout after a while
      await this.db
        .update(agentExportJobs)
        .set({
          currentStep: 'Waiting for export generator...',
          updatedAt: new Date(),
        })
        .where(eq(agentExportJobs.id, jobId));
    }
  }

  private async updateJobStatus(
    jobId: string,
    status: string,
    additionalData?: { errorMessage?: string; errorStack?: string },
  ): Promise<void> {
    const updateData: any = {
      status,
      updatedAt: new Date(),
    };

    if (status === 'failed' || status === 'expired') {
      updateData.completedAt = new Date();
    }

    if (additionalData?.errorMessage) {
      updateData.errorMessage = additionalData.errorMessage;
    }
    if (additionalData?.errorStack) {
      updateData.errorStack = additionalData.errorStack;
    }

    await this.db
      .update(agentExportJobs)
      .set(updateData)
      .where(eq(agentExportJobs.id, jobId));
  }

  private formatExportJob(job: any): any {
    return {
      id: job.id,
      agentId: job.agentId,
      workflowId: job.workflowId,
      status: job.status,
      agentName: job.agentName,
      agentSlug: job.agentSlug,
      exportVersion: job.exportVersion,
      exportOptions: job.exportOptions,
      progress: job.progress,
      currentStep: job.currentStep,
      fileSize: job.fileSize,
      downloadCount: job.downloadCount,
      validationResult: job.validationResult,
      exportedNodes: job.exportedNodes,
      exportedPrompts: job.exportedPrompts,
      unsupportedNodes: job.unsupportedNodes,
      warnings: job.warnings,
      errorMessage: job.errorMessage,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
      expiresAt: job.expiresAt,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    };
  }
}
