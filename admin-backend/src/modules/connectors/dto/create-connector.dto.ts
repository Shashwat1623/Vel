import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsObject,
  IsOptional,
  MaxLength,
} from 'class-validator';

export class CreateConnectorDto {
  @ApiProperty({ description: 'Connector name', example: 'Production Database' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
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
    example: 'database',
  })
  @IsEnum([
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
  ])
  connectorType:
    | 'database'
    | 'rest_api'
    | 'graphql'
    | 'email'
    | 'slack'
    | 'whatsapp'
    | 'sms'
    | 'calendar'
    | 'storage'
    | 'custom';

  @ApiProperty({
    description: 'Connection configuration (non-sensitive settings)',
    example: {
      host: 'db.example.com',
      port: 5432,
      database: 'myapp',
      ssl: true,
    },
  })
  @IsObject()
  config: Record<string, any>;

  @ApiPropertyOptional({
    description: 'Credentials (will be encrypted)',
    example: {
      username: 'admin',
      password: 'secret123',
    },
  })
  @IsOptional()
  @IsObject()
  credentials?: Record<string, any>;
}
