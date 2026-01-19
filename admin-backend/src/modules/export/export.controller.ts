import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  Query,
  Req,
  Res,
  UseGuards,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiHeader,
} from '@nestjs/swagger';
import { Response, Request } from 'express';
import { ExportService } from './export.service';
import { CreateExportDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { InternalApiKeyGuard } from '../auth/guards/internal-api-key.guard';
import { Public } from '../auth/decorators/public.decorator';

@ApiTags('Export')
@Controller()
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ExportController {
  constructor(private readonly exportService: ExportService) {}

  // ============================================
  // AGENT EXPORT ENDPOINTS
  // ============================================

  @Post('agents/:agentId/export')
  @ApiOperation({
    summary: 'Initiate agent export',
    description: 'Creates an export job for the agent\'s active published workflow. The export is processed asynchronously.',
  })
  @ApiParam({ name: 'agentId', description: 'Agent ID to export' })
  @ApiResponse({ status: 201, description: 'Export job created successfully' })
  @ApiResponse({ status: 400, description: 'Agent has no published workflow' })
  @ApiResponse({ status: 404, description: 'Agent not found' })
  async createExport(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Body() dto: CreateExportDto,
    @Req() req: Request,
  ) {
    const userId = (req as any).user?.id;
    return this.exportService.createExportJob(agentId, dto, userId);
  }

  @Get('agents/:agentId/exports')
  @ApiOperation({
    summary: 'List export jobs for an agent',
    description: 'Returns a paginated list of export jobs for the specified agent.',
  })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiQuery({ name: 'page', required: false, description: 'Page number', example: 1 })
  @ApiQuery({ name: 'limit', required: false, description: 'Items per page', example: 20 })
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'Filter by status',
    enum: ['pending', 'processing', 'completed', 'failed', 'expired'],
  })
  @ApiResponse({ status: 200, description: 'Export jobs retrieved successfully' })
  async listExports(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
  ) {
    return this.exportService.listExportJobs(agentId, {
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
      status,
    });
  }

  // ============================================
  // EXPORT JOB ENDPOINTS
  // ============================================

  @Get('export/jobs/:jobId/status')
  @ApiOperation({
    summary: 'Get export job status',
    description: 'Returns the current status and progress of an export job.',
  })
  @ApiParam({ name: 'jobId', description: 'Export job ID' })
  @ApiResponse({ status: 200, description: 'Export job status retrieved' })
  @ApiResponse({ status: 404, description: 'Export job not found' })
  async getExportStatus(@Param('jobId', ParseUUIDPipe) jobId: string) {
    return this.exportService.getExportJob(jobId);
  }

  @Get('export/jobs/:jobId/download')
  @ApiOperation({
    summary: 'Download exported agent',
    description: 'Downloads the generated zip file for a completed export. File is deleted after successful download.',
  })
  @ApiParam({ name: 'jobId', description: 'Export job ID' })
  @ApiResponse({ status: 200, description: 'File stream', content: { 'application/zip': {} } })
  @ApiResponse({ status: 400, description: 'Export not ready or expired' })
  @ApiResponse({ status: 404, description: 'Export job or file not found' })
  async downloadExport(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Res() res: Response,
  ) {
    const { stream, fileName, fileSize } = await this.exportService.getDownloadStream(jobId);

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', fileSize);

    // Pipe the file to response
    stream.pipe(res);

    // Cleanup after download completes
    stream.on('end', () => {
      this.exportService.cleanupAfterDownload(jobId).catch((err) => {
        console.error('Failed to cleanup after download:', err);
      });
    });

    // Handle errors
    stream.on('error', (err) => {
      console.error('Stream error:', err);
      if (!res.headersSent) {
        res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
          message: 'Failed to stream file',
          error: err.message,
        });
      }
    });
  }

  // ============================================
  // INTERNAL ENDPOINTS (for ai-runtime)
  // These endpoints use internal API key authentication
  // ============================================

  @Get('export/jobs/:jobId/data')
  @Public()
  @UseGuards(InternalApiKeyGuard)
  @ApiOperation({
    summary: 'Get workflow data for export (internal)',
    description: 'Returns the full workflow data needed by the Python export generator.',
  })
  @ApiHeader({ name: 'x-internal-api-key', description: 'Internal API key for service-to-service auth' })
  @ApiParam({ name: 'jobId', description: 'Export job ID' })
  @ApiResponse({ status: 200, description: 'Workflow data retrieved' })
  @ApiResponse({ status: 401, description: 'Invalid internal API key' })
  @ApiResponse({ status: 404, description: 'Export job not found' })
  async getExportData(@Param('jobId', ParseUUIDPipe) jobId: string) {
    return this.exportService.getWorkflowExportData(jobId);
  }

  @Post('export/jobs/:jobId/progress')
  @Public()
  @UseGuards(InternalApiKeyGuard)
  @ApiOperation({
    summary: 'Update export job progress (internal)',
    description: 'Called by the Python export generator to update job progress.',
  })
  @ApiHeader({ name: 'x-internal-api-key', description: 'Internal API key for service-to-service auth' })
  @ApiParam({ name: 'jobId', description: 'Export job ID' })
  @ApiResponse({ status: 200, description: 'Progress updated' })
  @ApiResponse({ status: 401, description: 'Invalid internal API key' })
  async updateProgress(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body()
    body: {
      progress: number;
      currentStep: string;
      exportedNodes?: number;
      exportedPrompts?: number;
      unsupportedNodes?: any[];
      warnings?: any[];
      validationResult?: any;
    },
  ) {
    await this.exportService.updateJobProgress(
      jobId,
      body.progress,
      body.currentStep,
      {
        exportedNodes: body.exportedNodes,
        exportedPrompts: body.exportedPrompts,
        unsupportedNodes: body.unsupportedNodes,
        warnings: body.warnings,
        validationResult: body.validationResult,
      },
    );
    return { success: true };
  }

  @Post('export/jobs/:jobId/complete')
  @Public()
  @UseGuards(InternalApiKeyGuard)
  @ApiOperation({
    summary: 'Mark export job as complete (internal)',
    description: 'Called by the Python export generator when export is complete.',
  })
  @ApiHeader({ name: 'x-internal-api-key', description: 'Internal API key for service-to-service auth' })
  @ApiParam({ name: 'jobId', description: 'Export job ID' })
  @ApiResponse({ status: 200, description: 'Job marked as complete' })
  @ApiResponse({ status: 401, description: 'Invalid internal API key' })
  async completeExport(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body() body: { filePath: string; fileSize: number },
  ) {
    await this.exportService.completeJob(jobId, body.filePath, body.fileSize);
    return { success: true };
  }

  @Post('export/jobs/:jobId/fail')
  @Public()
  @UseGuards(InternalApiKeyGuard)
  @ApiOperation({
    summary: 'Mark export job as failed (internal)',
    description: 'Called by the Python export generator when export fails.',
  })
  @ApiHeader({ name: 'x-internal-api-key', description: 'Internal API key for service-to-service auth' })
  @ApiParam({ name: 'jobId', description: 'Export job ID' })
  @ApiResponse({ status: 200, description: 'Job marked as failed' })
  @ApiResponse({ status: 401, description: 'Invalid internal API key' })
  async failExport(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body() body: { errorMessage: string; errorStack?: string },
  ) {
    await this.exportService.failJob(jobId, body.errorMessage, body.errorStack);
    return { success: true };
  }
}
