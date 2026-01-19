import { IsString, IsOptional, IsArray, IsNumber, IsObject, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UploadDocumentDto {
  @ApiProperty({ example: 'Product Documentation', description: 'Title for identifying the document' })
  @IsString()
  title: string;

  @ApiPropertyOptional({ example: 'Product Manual v2', description: 'Display name (defaults to title if not provided)' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Description of the document contents' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ type: [String], example: ['product', 'manual'], description: 'Tags for categorization' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ description: 'Custom metadata object' })
  @IsOptional()
  @IsObject()
  customMetadata?: Record<string, any>;

  @ApiPropertyOptional({ default: 1000, description: 'Characters per chunk' })
  @IsOptional()
  @IsNumber()
  @Min(100)
  @Max(4000)
  chunkSize?: number;

  @ApiPropertyOptional({ default: 200, description: 'Overlap between chunks in characters' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(500)
  chunkOverlap?: number;
}
