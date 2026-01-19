import { Injectable, Inject, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { eq, desc, and, sql, ilike, or, inArray } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '../../db/drizzle.module';
import { knowledgeDocuments, knowledgeVectors } from '../../db/schema';
import { UploadDocumentDto } from './dto/upload-document.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { ImportUrlDto } from './dto/import-url.dto';
import { SearchDocumentsDto, SearchResultDto } from './dto/search.dto';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class KnowledgeService {
  private readonly logger = new Logger(KnowledgeService.name);
  private readonly storageBasePath: string;
  private readonly aiRuntimeUrl: string;

  constructor(
    @Inject(DRIZZLE) private db: DrizzleDB,
    private configService: ConfigService,
  ) {
    this.storageBasePath = this.configService.get<string>('KNOWLEDGE_STORAGE_PATH', '/data/knowledge');
    this.aiRuntimeUrl = this.configService.get<string>('AI_RUNTIME_URL', 'http://ai-runtime:8000');
  }

  /**
   * Upload a document file and create initial record
   */
  async uploadDocument(
    file: Express.Multer.File,
    dto: UploadDocumentDto,
    userId: string,
    organizationId: string,
  ): Promise<any> {
    // Validate file type
    const allowedTypes = ['pdf', 'docx', 'txt', 'md', 'html'];
    const fileExtension = path.extname(file.originalname).toLowerCase().slice(1);

    if (!allowedTypes.includes(fileExtension)) {
      throw new BadRequestException(`File type .${fileExtension} is not supported. Allowed types: ${allowedTypes.join(', ')}`);
    }

    // Create document group ID for versioning
    const documentGroupId = randomUUID();
    const documentId = randomUUID();

    // Save file to local storage
    const filePath = await this.saveFile(organizationId, documentId, file);

    // Calculate adaptive chunk size if not provided
    const chunkParams = this.calculateChunkParams(file.size, fileExtension);
    const chunkSize = dto.chunkSize || chunkParams.chunkSize;
    const chunkOverlap = dto.chunkOverlap || chunkParams.chunkOverlap;

    // Create document record
    const [document] = await this.db.insert(knowledgeDocuments).values({
      id: documentId,
      organizationId,
      documentGroupId,
      version: 1,
      isLatest: true,
      title: dto.title,
      name: dto.name || dto.title,
      originalFilename: file.originalname,
      sourceType: 'file_upload',
      fileType: fileExtension,
      fileSizeBytes: file.size,
      filePath,
      status: 'pending',
      chunkSize,
      chunkOverlap,
      description: dto.description,
      tags: dto.tags || [],
      customMetadata: dto.customMetadata || {},
      createdBy: userId,
    }).returning();

    this.logger.log(`Document created: ${document.id}, title: ${dto.title}`);

    // Trigger async processing
    this.triggerDocumentProcessing(document.id).catch(err => {
      this.logger.error(`Failed to trigger document processing: ${err.message}`);
    });

    return this.findOne(document.id, organizationId);
  }

  /**
   * Import a document from URL
   */
  async importFromUrl(
    dto: ImportUrlDto,
    userId: string,
    organizationId: string,
  ): Promise<any> {
    // Create document group ID for versioning
    const documentGroupId = randomUUID();
    const documentId = randomUUID();

    // Detect file type from URL
    const urlPath = new URL(dto.url).pathname;
    let fileType = path.extname(urlPath).toLowerCase().slice(1) || 'html';

    // Normalize file types
    if (fileType === 'htm') fileType = 'html';

    // Calculate adaptive chunk size if not provided
    const chunkParams = this.calculateChunkParams(0, fileType); // Size unknown for URL
    const chunkSize = dto.chunkSize || chunkParams.chunkSize;
    const chunkOverlap = dto.chunkOverlap || chunkParams.chunkOverlap;

    // Create document record
    const [document] = await this.db.insert(knowledgeDocuments).values({
      id: documentId,
      organizationId,
      documentGroupId,
      version: 1,
      isLatest: true,
      title: dto.title,
      name: dto.name || dto.title,
      sourceType: 'url_import',
      sourceUrl: dto.url,
      fileType,
      status: 'pending',
      chunkSize,
      chunkOverlap,
      description: dto.description,
      tags: dto.tags || [],
      customMetadata: dto.customMetadata || {},
      createdBy: userId,
    }).returning();

    this.logger.log(`URL import created: ${document.id}, url: ${dto.url}`);

    // Trigger async processing
    this.triggerDocumentProcessing(document.id).catch(err => {
      this.logger.error(`Failed to trigger URL import processing: ${err.message}`);
    });

    return this.findOne(document.id, organizationId);
  }

  /**
   * Upload a new version of an existing document
   */
  async uploadNewVersion(
    documentGroupId: string,
    file: Express.Multer.File,
    dto: UploadDocumentDto,
    userId: string,
    organizationId: string,
  ): Promise<any> {
    // Check if document group exists and belongs to org
    const existingDocs = await this.db
      .select()
      .from(knowledgeDocuments)
      .where(and(
        eq(knowledgeDocuments.documentGroupId, documentGroupId),
        eq(knowledgeDocuments.organizationId, organizationId),
      ));

    if (existingDocs.length === 0) {
      throw new NotFoundException('Document group not found');
    }

    // Get max version
    const maxVersion = Math.max(...existingDocs.map(d => d.version));

    // Validate file type
    const allowedTypes = ['pdf', 'docx', 'txt', 'md', 'html'];
    const fileExtension = path.extname(file.originalname).toLowerCase().slice(1);

    if (!allowedTypes.includes(fileExtension)) {
      throw new BadRequestException(`File type .${fileExtension} is not supported`);
    }

    const documentId = randomUUID();

    // Save file
    const filePath = await this.saveFile(organizationId, documentId, file);

    // Mark all existing versions as not latest
    await this.db
      .update(knowledgeDocuments)
      .set({ isLatest: false, updatedAt: new Date() })
      .where(and(
        eq(knowledgeDocuments.documentGroupId, documentGroupId),
        eq(knowledgeDocuments.isLatest, true),
      ));

    // Calculate chunk params
    const chunkParams = this.calculateChunkParams(file.size, fileExtension);
    const chunkSize = dto.chunkSize || chunkParams.chunkSize;
    const chunkOverlap = dto.chunkOverlap || chunkParams.chunkOverlap;

    // Create new version
    const latestDoc = existingDocs.find(d => d.isLatest) || existingDocs[0];
    const [document] = await this.db.insert(knowledgeDocuments).values({
      id: documentId,
      organizationId,
      documentGroupId,
      version: maxVersion + 1,
      isLatest: true,
      title: dto.title || latestDoc.title,
      name: dto.name || latestDoc.name,
      originalFilename: file.originalname,
      sourceType: 'file_upload',
      fileType: fileExtension,
      fileSizeBytes: file.size,
      filePath,
      status: 'pending',
      chunkSize,
      chunkOverlap,
      description: dto.description || latestDoc.description,
      tags: dto.tags || (latestDoc.tags as string[]),
      customMetadata: dto.customMetadata || latestDoc.customMetadata,
      createdBy: userId,
    }).returning();

    this.logger.log(`New version created: ${document.id}, version: ${maxVersion + 1}`);

    // Trigger async processing
    this.triggerDocumentProcessing(document.id).catch(err => {
      this.logger.error(`Failed to trigger document processing: ${err.message}`);
    });

    return this.findOne(document.id, organizationId);
  }

  /**
   * List documents for dropdown selection (completed, latest only)
   */
  async listForDropdown(organizationId: string): Promise<{ id: string; title: string }[]> {
    const documents = await this.db
      .select({
        id: knowledgeDocuments.id,
        title: knowledgeDocuments.title,
      })
      .from(knowledgeDocuments)
      .where(and(
        eq(knowledgeDocuments.organizationId, organizationId),
        eq(knowledgeDocuments.status, 'completed'),
        eq(knowledgeDocuments.isLatest, true),
      ))
      .orderBy(knowledgeDocuments.title);

    return documents;
  }

  /**
   * List all documents for an organization
   */
  async findAll(
    organizationId: string,
    query?: {
      search?: string;
      status?: string;
      fileType?: string;
      latestOnly?: boolean;
      page?: number;
      limit?: number;
    },
  ): Promise<{ data: any[]; total: number; page: number; limit: number }> {
    const page = query?.page || 1;
    const limit = query?.limit || 20;
    const offset = (page - 1) * limit;
    const latestOnly = query?.latestOnly !== false;

    const conditions = [eq(knowledgeDocuments.organizationId, organizationId)];

    if (latestOnly) {
      conditions.push(eq(knowledgeDocuments.isLatest, true));
    }

    if (query?.search) {
      const searchCondition = or(
        sql`${knowledgeDocuments.title} ILIKE ${`%${query.search}%`}`,
        sql`${knowledgeDocuments.name} ILIKE ${`%${query.search}%`}`,
        sql`${knowledgeDocuments.description} ILIKE ${`%${query.search}%`}`
      );
      if (searchCondition) {
        conditions.push(searchCondition);
      }
    }

    if (query?.status) {
      conditions.push(eq(knowledgeDocuments.status, query.status as any));
    }

    if (query?.fileType) {
      conditions.push(eq(knowledgeDocuments.fileType, query.fileType));
    }

    const whereClause = and(...conditions);

    const [documents, countResult] = await Promise.all([
      this.db
        .select()
        .from(knowledgeDocuments)
        .where(whereClause)
        .orderBy(desc(knowledgeDocuments.createdAt))
        .limit(limit)
        .offset(offset),
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(knowledgeDocuments)
        .where(whereClause),
    ]);

    return {
      data: documents,
      total: Number(countResult[0]?.count || 0),
      page,
      limit,
    };
  }

  /**
   * Get a single document by ID
   */
  async findOne(documentId: string, organizationId?: string): Promise<any> {
    const conditions = [eq(knowledgeDocuments.id, documentId)];

    if (organizationId) {
      conditions.push(eq(knowledgeDocuments.organizationId, organizationId));
    }

    const documents = await this.db
      .select()
      .from(knowledgeDocuments)
      .where(and(...conditions));

    if (documents.length === 0) {
      throw new NotFoundException('Document not found');
    }

    return documents[0];
  }

  /**
   * Get document versions by group ID
   */
  async getVersions(documentGroupId: string, organizationId: string): Promise<any[]> {
    const documents = await this.db
      .select()
      .from(knowledgeDocuments)
      .where(and(
        eq(knowledgeDocuments.documentGroupId, documentGroupId),
        eq(knowledgeDocuments.organizationId, organizationId),
      ))
      .orderBy(desc(knowledgeDocuments.version));

    if (documents.length === 0) {
      throw new NotFoundException('Document group not found');
    }

    return documents;
  }

  /**
   * Get document chunks/vectors
   */
  async getChunks(
    documentId: string,
    organizationId: string,
    query?: { page?: number; limit?: number },
  ): Promise<{ data: any[]; total: number; page: number; limit: number }> {
    // Verify document exists and belongs to org
    await this.findOne(documentId, organizationId);

    const page = query?.page || 1;
    const limit = query?.limit || 50;
    const offset = (page - 1) * limit;

    const [chunks, countResult] = await Promise.all([
      this.db
        .select({
          id: knowledgeVectors.id,
          chunkIndex: knowledgeVectors.chunkIndex,
          chunkText: knowledgeVectors.chunkText,
          pageNumber: knowledgeVectors.pageNumber,
          sectionTitle: knowledgeVectors.sectionTitle,
          tokenCount: knowledgeVectors.tokenCount,
          metadata: knowledgeVectors.metadata,
        })
        .from(knowledgeVectors)
        .where(eq(knowledgeVectors.documentId, documentId))
        .orderBy(knowledgeVectors.chunkIndex)
        .limit(limit)
        .offset(offset),
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(knowledgeVectors)
        .where(eq(knowledgeVectors.documentId, documentId)),
    ]);

    return {
      data: chunks,
      total: Number(countResult[0]?.count || 0),
      page,
      limit,
    };
  }

  /**
   * Update document metadata
   */
  async update(
    documentId: string,
    dto: UpdateDocumentDto,
    organizationId: string,
  ): Promise<any> {
    // Verify document exists
    await this.findOne(documentId, organizationId);

    const updateData: any = { updatedAt: new Date() };

    if (dto.title !== undefined) updateData.title = dto.title;
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.tags !== undefined) updateData.tags = dto.tags;
    if (dto.customMetadata !== undefined) updateData.customMetadata = dto.customMetadata;

    await this.db
      .update(knowledgeDocuments)
      .set(updateData)
      .where(eq(knowledgeDocuments.id, documentId));

    return this.findOne(documentId, organizationId);
  }

  /**
   * Delete a document and its vectors
   */
  async remove(documentId: string, organizationId: string): Promise<void> {
    const document = await this.findOne(documentId, organizationId);

    // Delete vectors first (cascade should handle this, but being explicit)
    await this.db
      .delete(knowledgeVectors)
      .where(eq(knowledgeVectors.documentId, documentId));

    // Delete document
    await this.db
      .delete(knowledgeDocuments)
      .where(eq(knowledgeDocuments.id, documentId));

    // Delete files from storage
    if (document.filePath) {
      const docDir = path.dirname(document.filePath);
      try {
        await fs.promises.rm(docDir, { recursive: true });
      } catch (err) {
        this.logger.warn(`Failed to delete files for document ${documentId}: ${err.message}`);
      }
    }

    this.logger.log(`Document deleted: ${documentId}`);
  }

  /**
   * Reprocess a document (regenerate chunks and embeddings)
   */
  async reprocess(documentId: string, organizationId: string): Promise<any> {
    const document = await this.findOne(documentId, organizationId);

    // Delete existing vectors
    await this.db
      .delete(knowledgeVectors)
      .where(eq(knowledgeVectors.documentId, documentId));

    // Reset status
    await this.db
      .update(knowledgeDocuments)
      .set({
        status: 'pending',
        chunkCount: 0,
        errorMessage: null,
        processedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(knowledgeDocuments.id, documentId));

    // Trigger processing
    await this.triggerDocumentProcessing(documentId);

    return this.findOne(documentId, organizationId);
  }

  /**
   * Semantic search across documents
   */
  async search(
    dto: SearchDocumentsDto,
    organizationId: string,
  ): Promise<SearchResultDto[]> {
    // This will call the AI Runtime for semantic search
    try {
      const response = await fetch(`${this.aiRuntimeUrl}/internal/knowledge/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: dto.query,
          organization_id: organizationId,
          top_k: dto.topK || 5,
          similarity_threshold: dto.similarityThreshold || 0.7,
          document_ids: dto.documentIds,
          latest_only: dto.latestOnly !== false,
          include_metadata: dto.includeMetadata !== false,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new BadRequestException(`Search failed: ${error}`);
      }

      return await response.json();
    } catch (err) {
      this.logger.error(`Search failed: ${err.message}`);
      throw new BadRequestException(`Search failed: ${err.message}`);
    }
  }

  /**
   * Get processing status of a document
   */
  async getStatus(documentId: string, organizationId: string): Promise<{ status: string; chunkCount: number; errorMessage?: string }> {
    const document = await this.findOne(documentId, organizationId);

    return {
      status: document.status,
      chunkCount: document.chunkCount || 0,
      errorMessage: document.errorMessage,
    };
  }

  // ============================================
  // Private Helper Methods
  // ============================================

  /**
   * Save file to local storage
   */
  private async saveFile(
    organizationId: string,
    documentId: string,
    file: Express.Multer.File,
  ): Promise<string> {
    const ext = path.extname(file.originalname);
    const dirPath = path.join(this.storageBasePath, organizationId, documentId);
    const filePath = path.join(dirPath, `original${ext}`);

    await fs.promises.mkdir(dirPath, { recursive: true });
    await fs.promises.writeFile(filePath, file.buffer);

    return filePath;
  }

  /**
   * Calculate adaptive chunk parameters based on document size
   */
  private calculateChunkParams(sizeBytes: number, fileType: string): { chunkSize: number; chunkOverlap: number } {
    // Estimate character count
    let charCount = sizeBytes;
    if (fileType === 'pdf') {
      charCount = sizeBytes * 0.3; // PDFs have ~30% text content
    }

    if (charCount < 10000) {
      return { chunkSize: 500, chunkOverlap: 100 };
    } else if (charCount < 50000) {
      return { chunkSize: 1000, chunkOverlap: 200 };
    } else if (charCount < 200000) {
      return { chunkSize: 1500, chunkOverlap: 300 };
    } else {
      return { chunkSize: 2000, chunkOverlap: 400 };
    }
  }

  /**
   * Trigger document processing in AI Runtime
   */
  private async triggerDocumentProcessing(documentId: string): Promise<void> {
    try {
      const response = await fetch(`${this.aiRuntimeUrl}/internal/knowledge/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document_id: documentId }),
      });

      if (!response.ok) {
        const error = await response.text();
        this.logger.error(`Document processing trigger failed: ${error}`);

        // Update document status to failed
        await this.db
          .update(knowledgeDocuments)
          .set({
            status: 'failed',
            errorMessage: `Processing trigger failed: ${error}`,
            updatedAt: new Date(),
          })
          .where(eq(knowledgeDocuments.id, documentId));
      }
    } catch (err) {
      this.logger.error(`Document processing trigger failed: ${err.message}`);

      // Update document status to failed
      await this.db
        .update(knowledgeDocuments)
        .set({
          status: 'failed',
          errorMessage: `Processing trigger failed: ${err.message}`,
          updatedAt: new Date(),
        })
        .where(eq(knowledgeDocuments.id, documentId));
    }
  }
}
