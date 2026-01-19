import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreateConnectorDto } from './create-connector.dto';

export class UpdateConnectorDto extends PartialType(CreateConnectorDto) {
  @ApiPropertyOptional({ description: 'Whether connector is active' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
