import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WorkflowNodeResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  workflowId: string;

  @ApiProperty()
  nodeKey: string;

  @ApiProperty()
  nodeType: string;

  @ApiPropertyOptional()
  displayName?: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiProperty()
  positionX: number;

  @ApiProperty()
  positionY: number;

  @ApiProperty()
  config: Record<string, any>;

  @ApiProperty()
  inputTemplate: Record<string, any>;

  @ApiProperty()
  outputTemplate: Record<string, any>;

  @ApiPropertyOptional()
  promptOverride?: string;

  @ApiProperty()
  promptVariables: Record<string, any>;

  @ApiPropertyOptional()
  connectorId?: string;

  @ApiProperty()
  timeoutMs: number;

  @ApiProperty()
  retryCount: number;

  @ApiProperty()
  retryDelayMs: number;

  @ApiProperty()
  isEnabled: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class WorkflowEdgeResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  workflowId: string;

  @ApiProperty()
  sourceNodeId: string;

  @ApiProperty()
  targetNodeId: string;

  @ApiProperty()
  sourcePort: string;

  @ApiProperty()
  targetPort: string;

  @ApiProperty()
  edgeType: 'default' | 'conditional' | 'error';

  @ApiPropertyOptional()
  condition?: Record<string, any>;

  @ApiProperty()
  priority: number;

  @ApiPropertyOptional()
  label?: string;

  @ApiProperty()
  createdAt: Date;
}

export class WorkflowResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  agentId: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiProperty()
  workflowType: 'default' | 'custom';

  @ApiProperty()
  version: number;

  @ApiPropertyOptional()
  parentVersionId?: string;

  @ApiProperty()
  status: 'draft' | 'testing' | 'published' | 'archived';

  @ApiPropertyOptional()
  entryNodeId?: string;

  @ApiProperty()
  settings: Record<string, any>;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional()
  publishedAt?: Date;

  @ApiPropertyOptional()
  createdBy?: string;
}

export class WorkflowWithGraphResponseDto extends WorkflowResponseDto {
  @ApiProperty({ type: [WorkflowNodeResponseDto] })
  nodes: WorkflowNodeResponseDto[];

  @ApiProperty({ type: [WorkflowEdgeResponseDto] })
  edges: WorkflowEdgeResponseDto[];
}

export class ValidationErrorDto {
  @ApiProperty({ example: 'CYCLE_DETECTED', description: 'Error code' })
  code: string;

  @ApiProperty({ example: 'Cycle detected between nodes A and B', description: 'Error message' })
  message: string;

  @ApiPropertyOptional({ example: 'node_1', description: 'Related node key' })
  nodeKey?: string;

  @ApiPropertyOptional({ description: 'Related edge ID' })
  edgeId?: string;

  @ApiProperty({ enum: ['error', 'warning'], description: 'Severity level' })
  severity: 'error' | 'warning';
}

export class ValidationResultDto {
  @ApiProperty()
  isValid: boolean;

  @ApiProperty({ type: [ValidationErrorDto] })
  errors: ValidationErrorDto[];

  @ApiProperty({ type: [ValidationErrorDto] })
  warnings: ValidationErrorDto[];
}

export class WorkflowListItemDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiProperty()
  workflowType: 'default' | 'custom';

  @ApiProperty()
  version: number;

  @ApiProperty()
  status: 'draft' | 'testing' | 'published' | 'archived';

  @ApiProperty()
  nodeCount: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional()
  publishedAt?: Date;
}

export class PaginatedWorkflowsDto {
  @ApiProperty({ type: [WorkflowListItemDto] })
  data: WorkflowListItemDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;
}
