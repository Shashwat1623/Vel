import {
  IsString,
  IsOptional,
  IsNumber,
  IsObject,
  IsEnum,
  IsUUID,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class EdgeConditionDto {
  @ApiProperty({ example: 'intent.name', description: 'Field to evaluate' })
  @IsString()
  field: string;

  @ApiProperty({
    example: 'equals',
    enum: ['equals', 'not_equals', 'contains', 'not_contains', 'greater_than', 'less_than', 'in', 'not_in', 'is_empty', 'is_not_empty'],
    description: 'Comparison operator'
  })
  @IsString()
  operator: string;

  @ApiPropertyOptional({ example: 'greeting', description: 'Value to compare against' })
  @IsOptional()
  value?: any;
}

export class CreateWorkflowEdgeDto {
  @ApiProperty({ description: 'Source node ID' })
  @IsUUID()
  sourceNodeId: string;

  @ApiPropertyOptional({ description: 'Source node key (used as alternative to ID)' })
  @IsOptional()
  @IsString()
  sourceNodeKey?: string;

  @ApiProperty({ description: 'Target node ID' })
  @IsUUID()
  targetNodeId: string;

  @ApiPropertyOptional({ description: 'Target node key (used as alternative to ID)' })
  @IsOptional()
  @IsString()
  targetNodeKey?: string;

  @ApiPropertyOptional({ default: 'default', description: 'Source port name' })
  @IsOptional()
  @IsString()
  sourcePort?: string;

  @ApiPropertyOptional({ default: 'default', description: 'Target port name' })
  @IsOptional()
  @IsString()
  targetPort?: string;

  @ApiPropertyOptional({
    enum: ['default', 'conditional', 'error'],
    default: 'default',
    description: 'Edge type'
  })
  @IsOptional()
  @IsEnum(['default', 'conditional', 'error'])
  edgeType?: 'default' | 'conditional' | 'error';

  @ApiPropertyOptional({ type: EdgeConditionDto, description: 'Condition for conditional edges' })
  @IsOptional()
  @IsObject()
  condition?: EdgeConditionDto;

  @ApiPropertyOptional({ default: 0, description: 'Priority for multiple edges from same source' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  priority?: number;

  @ApiPropertyOptional({ example: 'On Success', description: 'Display label for edge' })
  @IsOptional()
  @IsString()
  label?: string;
}

export class UpdateWorkflowEdgeDto {
  @ApiPropertyOptional({ description: 'Source port name' })
  @IsOptional()
  @IsString()
  sourcePort?: string;

  @ApiPropertyOptional({ description: 'Target port name' })
  @IsOptional()
  @IsString()
  targetPort?: string;

  @ApiPropertyOptional({
    enum: ['default', 'conditional', 'error'],
    description: 'Edge type'
  })
  @IsOptional()
  @IsEnum(['default', 'conditional', 'error'])
  edgeType?: 'default' | 'conditional' | 'error';

  @ApiPropertyOptional({ type: EdgeConditionDto, description: 'Condition for conditional edges' })
  @IsOptional()
  @IsObject()
  condition?: EdgeConditionDto;

  @ApiPropertyOptional({ description: 'Priority for multiple edges from same source' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  priority?: number;

  @ApiPropertyOptional({ description: 'Display label for edge' })
  @IsOptional()
  @IsString()
  label?: string;
}
