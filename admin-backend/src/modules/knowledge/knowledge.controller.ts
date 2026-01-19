import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  UseInterceptors,
  UploadedFile,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiConsumes, ApiQuery, ApiBody } from '@nestjs/swagger';
import { KnowledgeService } from './knowledge.service';
import { UploadDocumentDto, UpdateDocumentDto, ImportUrlDto, SearchDocumentsDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('knowledge')
@Controller('knowledge')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class KnowledgeController {
  constructor(private readonly knowledgeService: KnowledgeService) {}

  @Post('documents')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  }))
  @ApiOperation({ summary: 'Upload a document' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        title: { type: 'string' },
        name: { type: 'string' },
        description: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        chunkSize: { type: 'number' },
        chunkOverlap: { type: 'number' },
      },
      required: ['file', 'title'],
    },
  })
  @ApiResponse({ status: 201, description: 'Document uploaded successfully' })
  @ApiResponse({ status: 400, description: 'Invalid file type or parameters' })
  async uploadDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadDocumentDto,
    @Request() req: any,
  ) {
    return this.knowledgeService.uploadDocument(
      file,
      dto,
      req.user.sub,
      req.user.organizationId,
    );
  }

  @Post('documents/import-url')
  @ApiOperation({ summary: 'Import a document from URL' })
  @ApiResponse({ status: 201, description: 'Document import initiated' })
  @ApiResponse({ status: 400, description: 'Invalid URL or parameters' })
  async importFromUrl(
    @Body() dto: ImportUrlDto,
    @Request() req: any,
  ) {
    return this.knowledgeService.importFromUrl(
      dto,
      req.user.sub,
      req.user.organizationId,
    );
  }

  @Post('documents/:groupId/versions')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 50 * 1024 * 1024 },
  }))
  @ApiOperation({ summary: 'Upload a new version of an existing document' })
  @ApiConsumes('multipart/form-data')
  @ApiResponse({ status: 201, description: 'New version uploaded successfully' })
  @ApiResponse({ status: 404, description: 'Document group not found' })
  async uploadNewVersion(
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadDocumentDto,
    @Request() req: any,
  ) {
    return this.knowledgeService.uploadNewVersion(
      groupId,
      file,
      dto,
      req.user.sub,
      req.user.organizationId,
    );
  }

  @Get('dropdown')
  @ApiOperation({ summary: 'List documents for dropdown selection (completed documents only)' })
  @ApiResponse({ status: 200, description: 'List of documents for dropdown' })
  async listForDropdown(@Request() req: any) {
    return this.knowledgeService.listForDropdown(req.user.organizationId);
  }

  @Get('documents')
  @ApiOperation({ summary: 'List all documents' })
  @ApiQuery({ name: 'search', required: false, description: 'Search in title, name, description' })
  @ApiQuery({ name: 'status', required: false, enum: ['pending', 'processing', 'completed', 'failed'] })
  @ApiQuery({ name: 'fileType', required: false, description: 'Filter by file type (pdf, docx, etc)' })
  @ApiQuery({ name: 'latestOnly', required: false, type: Boolean, description: 'Only show latest versions (default: true)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'List of documents' })
  async findAll(
    @Query() query: any,
    @Request() req: any,
  ) {
    const parsedQuery = {
      ...query,
      latestOnly: query.latestOnly === 'false' ? false : true,
      page: query.page ? parseInt(query.page) : undefined,
      limit: query.limit ? parseInt(query.limit) : undefined,
    };

    return this.knowledgeService.findAll(req.user.organizationId, parsedQuery);
  }

  @Get('documents/:id')
  @ApiOperation({ summary: 'Get document details' })
  @ApiResponse({ status: 200, description: 'Document details' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: any,
  ) {
    return this.knowledgeService.findOne(id, req.user.organizationId);
  }

  @Get('documents/:id/versions')
  @ApiOperation({ summary: 'Get all versions of a document' })
  @ApiResponse({ status: 200, description: 'List of document versions' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  async getVersions(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: any,
  ) {
    // First get the document to find its group ID
    const document = await this.knowledgeService.findOne(id, req.user.organizationId);
    return this.knowledgeService.getVersions(document.documentGroupId, req.user.organizationId);
  }

  @Get('documents/:id/chunks')
  @ApiOperation({ summary: 'Get document chunks' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'List of document chunks' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  async getChunks(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: any,
    @Request() req: any,
  ) {
    const parsedQuery = {
      page: query.page ? parseInt(query.page) : undefined,
      limit: query.limit ? parseInt(query.limit) : undefined,
    };

    return this.knowledgeService.getChunks(id, req.user.organizationId, parsedQuery);
  }

  @Get('documents/:id/status')
  @ApiOperation({ summary: 'Get document processing status' })
  @ApiResponse({ status: 200, description: 'Document status' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  async getStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: any,
  ) {
    return this.knowledgeService.getStatus(id, req.user.organizationId);
  }

  @Put('documents/:id')
  @ApiOperation({ summary: 'Update document metadata' })
  @ApiResponse({ status: 200, description: 'Document updated successfully' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDocumentDto,
    @Request() req: any,
  ) {
    return this.knowledgeService.update(id, dto, req.user.organizationId);
  }

  @Post('documents/:id/reprocess')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reprocess a document (regenerate chunks and embeddings)' })
  @ApiResponse({ status: 200, description: 'Reprocessing initiated' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  async reprocess(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: any,
  ) {
    return this.knowledgeService.reprocess(id, req.user.organizationId);
  }

  @Delete('documents/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a document' })
  @ApiResponse({ status: 204, description: 'Document deleted' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: any,
  ) {
    await this.knowledgeService.remove(id, req.user.organizationId);
  }

  @Post('search')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Semantic search across documents' })
  @ApiResponse({ status: 200, description: 'Search results' })
  @ApiResponse({ status: 400, description: 'Search failed' })
  async search(
    @Body() dto: SearchDocumentsDto,
    @Request() req: any,
  ) {
    return this.knowledgeService.search(dto, req.user.organizationId);
  }
}
