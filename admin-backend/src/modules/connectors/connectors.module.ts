import { Module } from '@nestjs/common';
import { DrizzleModule } from '../../db/drizzle.module';
import { EncryptionService } from '../../common/encryption.service';
import { ConnectorsController } from './connectors.controller';
import { ConnectorsService } from './connectors.service';

@Module({
  imports: [DrizzleModule],
  controllers: [ConnectorsController],
  providers: [ConnectorsService, EncryptionService],
  exports: [ConnectorsService],
})
export class ConnectorsModule {}
