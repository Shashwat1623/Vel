import { IsArray, ValidateNested, IsOptional, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CreateWorkflowNodeDto } from './workflow-node.dto';
import { CreateWorkflowEdgeDto } from './workflow-edge.dto';

export class SaveGraphNodeDto extends CreateWorkflowNodeDto {
  @ApiPropertyOptional({ description: 'Existing node ID for updates' })
  @IsOptional()
  @IsUUID()
  id?: string;
}

export class SaveGraphEdgeDto extends CreateWorkflowEdgeDto {
  @ApiPropertyOptional({ description: 'Existing edge ID for updates' })
  @IsOptional()
  @IsUUID()
  id?: string;
}

export class SaveGraphDto {
  @ApiProperty({ type: [SaveGraphNodeDto], description: 'All nodes in the workflow' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaveGraphNodeDto)
  nodes: SaveGraphNodeDto[];

  @ApiProperty({ type: [SaveGraphEdgeDto], description: 'All edges in the workflow' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaveGraphEdgeDto)
  edges: SaveGraphEdgeDto[];

  @ApiPropertyOptional({ description: 'Entry node key' })
  @IsOptional()
  entryNodeKey?: string;
}
