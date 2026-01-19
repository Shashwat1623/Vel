import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PortDefinitionDto {
  @ApiProperty({ description: 'Port name/identifier' })
  name: string;

  @ApiProperty({ description: 'Port data type' })
  type: string;

  @ApiPropertyOptional({ description: 'Whether port is required' })
  required?: boolean;

  @ApiPropertyOptional({ description: 'Port description' })
  description?: string;
}

export class NodeTypeResponseDto {
  @ApiProperty({ description: 'Unique node type identifier' })
  nodeType: string;

  @ApiProperty({ description: 'Display name for UI' })
  displayName: string;

  @ApiPropertyOptional({ description: 'Node description' })
  description?: string;

  @ApiProperty({
    description: 'Node category',
    enum: [
      'trigger',
      'input',
      'ai_llm',
      'logic',
      'data',
      'integration',
      'document',
      'communication',
      'human_handoff',
      'training',
      'analytics',
      'security',
      'utility',
    ],
  })
  category: string;

  @ApiProperty({
    description: 'Node complexity',
    enum: ['low', 'medium', 'high'],
  })
  complexity: string;

  @ApiProperty({ description: 'Icon identifier' })
  icon: string;

  @ApiProperty({ description: 'Node color (hex)' })
  color: string;

  @ApiPropertyOptional({ description: 'JSON Schema for node configuration' })
  configSchema?: Record<string, any>;

  @ApiPropertyOptional({ description: 'JSON Schema for input template' })
  inputSchema?: Record<string, any>;

  @ApiPropertyOptional({ description: 'JSON Schema for output template' })
  outputSchema?: Record<string, any>;

  @ApiProperty({
    description: 'Input port definitions',
    type: [PortDefinitionDto],
  })
  inputPorts: PortDefinitionDto[];

  @ApiProperty({
    description: 'Output port definitions',
    type: [PortDefinitionDto],
  })
  outputPorts: PortDefinitionDto[];

  @ApiPropertyOptional({
    description: 'State fields required by this node',
    type: [String],
  })
  requiredStateFields?: string[];

  @ApiPropertyOptional({
    description: 'State fields output by this node',
    type: [String],
  })
  outputStateFields?: string[];

  @ApiProperty({ description: 'Whether node supports conditional routing' })
  supportsConditionalRouting: boolean;

  @ApiProperty({
    description: 'Available routing outputs for conditional routing',
    type: [String],
  })
  routingOutputs: string[];

  @ApiProperty({ description: 'Whether node is an entry point (trigger)' })
  isEntryPoint: boolean;

  @ApiProperty({ description: 'Whether node is terminal (no outgoing edges)' })
  isTerminal: boolean;

  @ApiPropertyOptional({ description: 'Maximum instances of this node per workflow' })
  maxInstances?: number;

  @ApiPropertyOptional({
    description: 'Connector type required by this node',
    enum: [
      'database',
      'rest_api',
      'graphql',
      'email',
      'slack',
      'whatsapp',
      'sms',
      'calendar',
      'storage',
      'custom',
    ],
  })
  requiresConnector?: string;

  @ApiProperty({ description: 'Whether node supports streaming execution' })
  supportsStreaming: boolean;

  @ApiProperty({ description: 'Default timeout in milliseconds' })
  defaultTimeoutMs: number;

  @ApiProperty({ description: 'Whether node is part of MVP' })
  isMvp: boolean;
}

export class NodeTypeByCategoryDto {
  @ApiProperty({ description: 'Category name' })
  category: string;

  @ApiProperty({
    description: 'Node types in this category',
    type: [NodeTypeResponseDto],
  })
  nodeTypes: NodeTypeResponseDto[];
}
