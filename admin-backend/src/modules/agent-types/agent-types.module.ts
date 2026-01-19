import { Module } from '@nestjs/common';
import { AgentTypesService } from './agent-types.service';
import { AgentTypesController } from './agent-types.controller';
import { DrizzleModule } from '../../db/drizzle.module';

@Module({
    imports: [DrizzleModule],
    controllers: [AgentTypesController],
    providers: [AgentTypesService],
    exports: [AgentTypesService],
})
export class AgentTypesModule { }
