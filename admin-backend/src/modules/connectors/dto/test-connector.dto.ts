import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional } from 'class-validator';

export class TestConnectorDto {
  @ApiPropertyOptional({
    description: 'Override credentials for test (not saved)',
    example: {
      username: 'test_user',
      password: 'test_pass',
    },
  })
  @IsOptional()
  @IsObject()
  credentials?: Record<string, any>;

  @ApiPropertyOptional({
    description: 'Override config for test (not saved)',
    example: {
      host: 'test.db.example.com',
    },
  })
  @IsOptional()
  @IsObject()
  config?: Record<string, any>;
}
