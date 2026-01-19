import {
  IsString,
  IsOptional,
  IsNumber,
  IsObject,
  IsBoolean,
  IsUUID,
  ValidateNested,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateWorkflowNodeDto {
  @ApiProperty({ example: 'chat_trigger_1', description: 'Unique key for the node within the workflow' })
  @IsString()
  nodeKey: string;

  @ApiProperty({ example: 'chat_trigger', description: 'Node type from system_node_types' })
  @IsString()
  nodeType: string;

  @ApiPropertyOptional({ example: 'Welcome Message', description: 'Custom display name' })
  @IsOptional()
  @IsString()
  displayName?: string;

  @ApiPropertyOptional({ description: 'Node description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 100, description: 'X position on canvas' })
  @IsOptional()
  @IsNumber()
  positionX?: number;

  @ApiPropertyOptional({ example: 200, description: 'Y position on canvas' })
  @IsOptional()
  @IsNumber()
  positionY?: number;

  @ApiPropertyOptional({ description: 'Node-specific configuration' })
  @IsOptional()
  @IsObject()
  config?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Input mapping template' })
  @IsOptional()
  @IsObject()
  inputTemplate?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Output mapping template' })
  @IsOptional()
  @IsObject()
  outputTemplate?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Custom prompt override for LLM nodes' })
  @IsOptional()
  @IsString()
  promptOverride?: string;

  @ApiPropertyOptional({ description: 'Variables for prompt templates' })
  @IsOptional()
  @IsObject()
  promptVariables?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Connector ID for integration nodes' })
  @IsOptional()
  @IsUUID()
  connectorId?: string;

  @ApiPropertyOptional({ default: 30000, description: 'Execution timeout in milliseconds' })
  @IsOptional()
  @IsNumber()
  @Min(1000)
  @Max(600000)
  timeoutMs?: number;

  @ApiPropertyOptional({ default: 0, description: 'Number of retry attempts' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(5)
  retryCount?: number;

  @ApiPropertyOptional({ default: 1000, description: 'Delay between retries in milliseconds' })
  @IsOptional()
  @IsNumber()
  @Min(100)
  @Max(60000)
  retryDelayMs?: number;

  @ApiPropertyOptional({ default: true, description: 'Whether the node is enabled' })
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;
}

export class UpdateWorkflowNodeDto {
  @ApiPropertyOptional({ example: 'Welcome Message', description: 'Custom display name' })
  @IsOptional()
  @IsString()
  displayName?: string;

  @ApiPropertyOptional({ description: 'Node description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 100, description: 'X position on canvas' })
  @IsOptional()
  @IsNumber()
  positionX?: number;

  @ApiPropertyOptional({ example: 200, description: 'Y position on canvas' })
  @IsOptional()
  @IsNumber()
  positionY?: number;

  @ApiPropertyOptional({ description: 'Node-specific configuration' })
  @IsOptional()
  @IsObject()
  config?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Input mapping template' })
  @IsOptional()
  @IsObject()
  inputTemplate?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Output mapping template' })
  @IsOptional()
  @IsObject()
  outputTemplate?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Custom prompt override for LLM nodes' })
  @IsOptional()
  @IsString()
  promptOverride?: string;

  @ApiPropertyOptional({ description: 'Variables for prompt templates' })
  @IsOptional()
  @IsObject()
  promptVariables?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Connector ID for integration nodes' })
  @IsOptional()
  @IsUUID()
  connectorId?: string;

  @ApiPropertyOptional({ description: 'Execution timeout in milliseconds' })
  @IsOptional()
  @IsNumber()
  @Min(1000)
  @Max(600000)
  timeoutMs?: number;

  @ApiPropertyOptional({ description: 'Number of retry attempts' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(5)
  retryCount?: number;

  @ApiPropertyOptional({ description: 'Delay between retries in milliseconds' })
  @IsOptional()
  @IsNumber()
  @Min(100)
  @Max(60000)
  retryDelayMs?: number;

  @ApiPropertyOptional({ description: 'Whether the node is enabled' })
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;
}
