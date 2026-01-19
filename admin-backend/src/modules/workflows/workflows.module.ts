import { Module } from '@nestjs/common';
import { WorkflowsController } from './workflows.controller';
import { WorkflowsService } from './workflows.service';
import { WorkflowValidationService } from './workflow-validation.service';
import { DrizzleModule } from '../../db/drizzle.module';

@Module({
  imports: [DrizzleModule],
  controllers: [WorkflowsController],
  providers: [WorkflowsService, WorkflowValidationService],
  exports: [WorkflowsService, WorkflowValidationService],
})
export class WorkflowsModule {}
