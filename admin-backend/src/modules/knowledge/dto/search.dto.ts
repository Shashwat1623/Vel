import { IsString, IsOptional, IsArray, IsNumber, IsBoolean, IsUUID, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SearchDocumentsDto {
  @ApiProperty({ example: 'How do I install the product?', description: 'Query text for semantic search' })
  @IsString()
  query: string;

  @ApiPropertyOptional({ default: 5, description: 'Number of results to return' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(50)
  topK?: number;

  @ApiPropertyOptional({ default: 0.7, description: 'Minimum similarity score (0-1)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  similarityThreshold?: number;

  @ApiPropertyOptional({ type: [String], description: 'Filter by specific document IDs' })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  documentIds?: string[];

  @ApiPropertyOptional({ default: true, description: 'Include document metadata in results' })
  @IsOptional()
  @IsBoolean()
  includeMetadata?: boolean;

  @ApiPropertyOptional({ default: true, description: 'Only search in latest versions' })
  @IsOptional()
  @IsBoolean()
  latestOnly?: boolean;
}

export class SearchResultDto {
  id: string;
  documentId: string;
  documentTitle: string;
  chunkText: string;
  chunkIndex: number;
  similarityScore: number;
  pageNumber?: number;
  sectionTitle?: string;
  metadata?: Record<string, any>;
}
