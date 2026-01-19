import { IsString, IsOptional, IsArray, IsBoolean, IsNumber, IsObject, IsEnum, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAgentDto {
  @ApiProperty({ example: 'Sales Assistant', description: 'Agent name' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: 'Agent description' })
  @IsOptional()
  @IsString()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Agent Type ID' })
  @IsOptional()
  @IsString()
  agentTypeId?: string;

  @ApiPropertyOptional({ enum: ['INTAKE', 'HELP_DESK', 'TRAINING'], default: 'INTAKE', description: 'Agent Type' })
  @IsOptional()
  @IsEnum(['INTAKE', 'HELP_DESK', 'TRAINING'])
  type?: 'INTAKE' | 'HELP_DESK' | 'TRAINING';

  @ApiPropertyOptional({ type: [String], example: ['sales', 'support'], description: 'Tags for categorization' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ description: 'Agent configuration (JSON)', default: {} })
  @IsOptional()
  @IsObject()
  config?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Is agent published?', default: false })
  @IsOptional()
  @IsBoolean()
  published?: boolean;

  @ApiPropertyOptional({ enum: ['openai', 'anthropic'], default: 'openai', description: 'LLM provider' })
  @IsOptional()
  @IsEnum(['openai', 'anthropic'])
  llmProvider?: 'openai' | 'anthropic';

  @ApiPropertyOptional({ default: 'gpt-4-turbo-preview', description: 'LLM model name' })
  @IsOptional()
  @IsString()
  llmModel?: string;

  @ApiPropertyOptional({ default: 0, description: 'LLM temperature (0-2)', minimum: 0, maximum: 2 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(2)
  llmTemperature?: number;
}
