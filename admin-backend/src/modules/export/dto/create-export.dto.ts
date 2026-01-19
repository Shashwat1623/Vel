import { IsOptional, IsBoolean, IsString, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CreateExportDto {
  @ApiPropertyOptional({
    description: 'Workflow ID to export (uses latest published if not specified)',
  })
  @IsOptional()
  @IsUUID()
  workflowId?: string;

  @ApiPropertyOptional({
    description: 'Include test files in export',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  includeTests?: boolean;

  @ApiPropertyOptional({
    description: 'Fail export on validation warnings (strict mode)',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  validateStrict?: boolean;

  @ApiPropertyOptional({
    description: 'Custom agent name for the exported package',
  })
  @IsOptional()
  @IsString()
  agentName?: string;

  @ApiPropertyOptional({
    description: 'Export version string',
    default: '1.0.0',
  })
  @IsOptional()
  @IsString()
  exportVersion?: string;
}
