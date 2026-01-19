import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ConnectorResponseDto {
  @ApiProperty({ description: 'Connector UUID' })
  id: string;

  @ApiProperty({ description: 'Agent UUID' })
  agentId: string;

  @ApiProperty({ description: 'Connector name' })
  name: string;

  @ApiProperty({
    description: 'Connector type',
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
  connectorType: string;

  @ApiProperty({ description: 'Connection configuration (non-sensitive)' })
  config: Record<string, any>;

  @ApiProperty({ description: 'Whether credentials are configured' })
  hasCredentials: boolean;

  @ApiPropertyOptional({ description: 'Last health check timestamp' })
  lastHealthCheck?: string;

  @ApiProperty({ description: 'Whether connection is healthy' })
  isHealthy: boolean;

  @ApiPropertyOptional({ description: 'Health check message' })
  healthMessage?: string;

  @ApiProperty({ description: 'Whether connector is active' })
  isActive: boolean;

  @ApiProperty({ description: 'Creation timestamp' })
  createdAt: string;

  @ApiProperty({ description: 'Last update timestamp' })
  updatedAt: string;
}

export class TestConnectorResultDto {
  @ApiProperty({ description: 'Whether connection test succeeded' })
  success: boolean;

  @ApiPropertyOptional({ description: 'Success or error message' })
  message?: string;

  @ApiPropertyOptional({ description: 'Connection latency in milliseconds' })
  latencyMs?: number;

  @ApiPropertyOptional({ description: 'Additional details from test' })
  details?: Record<string, any>;
}

export class PaginatedConnectorsDto {
  @ApiProperty({ type: [ConnectorResponseDto] })
  items: ConnectorResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;
}
