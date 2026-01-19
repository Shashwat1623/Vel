import {
  IsString,
  IsOptional,
  IsObject,
  IsEnum,
  IsUUID,
  IsNumber,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { WorkflowSettingsDto } from './create-workflow.dto';

export class UpdateWorkflowDto {
  @ApiPropertyOptional({ example: 'Customer Support Workflow v2', description: 'Workflow name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Workflow description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Entry node ID' })
  @IsOptional()
  @IsUUID()
  entryNodeId?: string;

  @ApiPropertyOptional({ type: WorkflowSettingsDto, description: 'Workflow settings' })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => WorkflowSettingsDto)
  settings?: WorkflowSettingsDto;

  @ApiPropertyOptional({ description: 'Graph snapshot for backup/import' })
  @IsOptional()
  @IsObject()
  graphSnapshot?: Record<string, any>;
}

export class CloneWorkflowDto {
  @ApiPropertyOptional({ example: 'Customer Support Workflow (Copy)', description: 'New workflow name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: 2, description: 'Specific version for the clone' })
  @IsOptional()
  @IsNumber()
  version?: number;
}
