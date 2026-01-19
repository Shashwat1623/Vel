import { Module } from '@nestjs/common';
import { DrizzleModule } from '../../db/drizzle.module';
import { NodeTypesController } from './node-types.controller';
import { NodeTypesService } from './node-types.service';

@Module({
  imports: [DrizzleModule],
  controllers: [NodeTypesController],
  providers: [NodeTypesService],
  exports: [NodeTypesService],
})
export class NodeTypesModule {}
