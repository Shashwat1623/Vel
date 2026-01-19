import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Helper classes must be defined first (before being used as types)
export class ValidationResult {
  @ApiProperty({ description: 'Whether validation passed' })
  isValid: boolean;

  @ApiPropertyOptional({ description: 'Validation errors' })
  errors?: string[];

  @ApiPropertyOptional({ description: 'Validation warnings' })
  warnings?: string[];
}

export class UnsupportedNode {
  @ApiProperty({ description: 'Node key' })
  nodeKey: string;

  @ApiProperty({ description: 'Node type' })
  nodeType: string;

  @ApiProperty({ description: 'Reason why unsupported' })
  reason: string;
}

export class ExportWarning {
  @ApiProperty({ description: 'Warning code' })
  code: string;

  @ApiProperty({ description: 'Warning message' })
  message: string;
}

// Main DTOs
export class ExportJobResponseDto {
  @ApiProperty({ description: 'Export job ID' })
  id: string;

  @ApiProperty({ description: 'Agent ID being exported' })
  agentId: string;

  @ApiProperty({ description: 'Workflow ID being exported' })
  workflowId: string;

  @ApiProperty({
    description: 'Job status',
    enum: ['pending', 'processing', 'completed', 'failed', 'expired'],
  })
  status: string;

  @ApiProperty({ description: 'Agent name in the export' })
  agentName: string;

  @ApiProperty({ description: 'URL-safe agent slug' })
  agentSlug: string;

  @ApiPropertyOptional({ description: 'Export version' })
  exportVersion?: string;

  @ApiPropertyOptional({ description: 'Progress percentage (0-100)' })
  progress?: number;

  @ApiPropertyOptional({ description: 'Current processing step' })
  currentStep?: string;

  @ApiPropertyOptional({ description: 'File size in bytes when complete' })
  fileSize?: number;

  @ApiPropertyOptional({ description: 'Number of download attempts' })
  downloadCount?: number;

  @ApiPropertyOptional({ description: 'Validation result', type: ValidationResult })
  validationResult?: ValidationResult;

  @ApiPropertyOptional({ description: 'Number of exported nodes' })
  exportedNodes?: number;

  @ApiPropertyOptional({ description: 'Number of exported prompts' })
  exportedPrompts?: number;

  @ApiPropertyOptional({ description: 'List of unsupported nodes', type: [UnsupportedNode] })
  unsupportedNodes?: UnsupportedNode[];

  @ApiPropertyOptional({ description: 'Warnings generated during export', type: [ExportWarning] })
  warnings?: ExportWarning[];

  @ApiPropertyOptional({ description: 'Error message if failed' })
  errorMessage?: string;

  @ApiPropertyOptional({ description: 'When processing started' })
  startedAt?: Date;

  @ApiPropertyOptional({ description: 'When processing completed' })
  completedAt?: Date;

  @ApiPropertyOptional({ description: 'When download link expires' })
  expiresAt?: Date;

  @ApiProperty({ description: 'When job was created' })
  createdAt: Date;

  @ApiProperty({ description: 'When job was last updated' })
  updatedAt: Date;
}

export class ExportStatusResponseDto {
  @ApiProperty({ description: 'Export job details', type: ExportJobResponseDto })
  job: ExportJobResponseDto;

  @ApiPropertyOptional({ description: 'Download URL (available when completed)' })
  downloadUrl?: string;
}

export class ExportDownloadResponseDto {
  @ApiProperty({ description: 'File name' })
  fileName: string;

  @ApiProperty({ description: 'Content type' })
  contentType: string;

  @ApiProperty({ description: 'File size in bytes' })
  fileSize: number;
}

export class ExportListResponseDto {
  @ApiProperty({ description: 'List of export jobs', type: [ExportJobResponseDto] })
  data: ExportJobResponseDto[];

  @ApiProperty({ description: 'Total count' })
  total: number;

  @ApiProperty({ description: 'Current page' })
  page: number;

  @ApiProperty({ description: 'Items per page' })
  limit: number;
}
