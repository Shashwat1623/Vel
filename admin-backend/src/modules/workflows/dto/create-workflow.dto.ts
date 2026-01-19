import {
  IsString,
  IsOptional,
  IsObject,
  IsEnum,
  ValidateNested,
  IsArray,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CreateWorkflowNodeDto } from './workflow-node.dto';
import { CreateWorkflowEdgeDto } from './workflow-edge.dto';

export class WorkflowSettingsDto {
  @ApiPropertyOptional({ default: 300000, description: 'Global timeout in milliseconds' })
  @IsOptional()
  timeoutMs?: number;

  @ApiPropertyOptional({ default: 3, description: 'Default retry count for nodes' })
  @IsOptional()
  defaultRetryCount?: number;

  @ApiPropertyOptional({ description: 'Maximum cost limit for workflow execution' })
  @IsOptional()
  maxCostLimit?: number;

  @ApiPropertyOptional({ description: 'Maximum token limit for workflow execution' })
  @IsOptional()
  maxTokenLimit?: number;

  @ApiPropertyOptional({ default: true, description: 'Enable execution tracing' })
  @IsOptional()
  enableTracing?: boolean;
}

export class CreateWorkflowDto {
  @ApiProperty({ example: 'Customer Support Workflow', description: 'Workflow name' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: 'Workflow description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    enum: ['default', 'custom'],
    default: 'custom',
    description: 'Workflow type'
  })
  @IsOptional()
  @IsEnum(['default', 'custom'])
  workflowType?: 'default' | 'custom';

  @ApiPropertyOptional({ type: WorkflowSettingsDto, description: 'Workflow settings' })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => WorkflowSettingsDto)
  settings?: WorkflowSettingsDto;

  @ApiPropertyOptional({ type: [CreateWorkflowNodeDto], description: 'Initial nodes' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateWorkflowNodeDto)
  nodes?: CreateWorkflowNodeDto[];

  @ApiPropertyOptional({ type: [CreateWorkflowEdgeDto], description: 'Initial edges' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateWorkflowEdgeDto)
  edges?: CreateWorkflowEdgeDto[];
}
