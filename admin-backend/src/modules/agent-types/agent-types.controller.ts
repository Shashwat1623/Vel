import {
    Controller,
    Get,
    Post,
    Body,
    Patch,
    Param,
    Delete,
    UseGuards,
} from '@nestjs/common';
import { AgentTypesService } from './agent-types.service';
import { CreateAgentTypeDto } from './dto/create-agent-type.dto';
import { UpdateAgentTypeDto } from './dto/update-agent-type.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('agent-types')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AgentTypesController {
    constructor(private readonly agentTypesService: AgentTypesService) { }

    @Post()
    @Roles('super_admin')
    create(@Body() createAgentTypeDto: CreateAgentTypeDto) {
        return this.agentTypesService.create(createAgentTypeDto);
    }

    @Get()
    findAll() {
        return this.agentTypesService.findAll();
    }

    @Get('active')
    findActive() {
        return this.agentTypesService.findActive();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.agentTypesService.findOne(id);
    }

    @Patch(':id')
    @Roles('super_admin')
    update(
        @Param('id') id: string,
        @Body() updateAgentTypeDto: UpdateAgentTypeDto,
    ) {
        return this.agentTypesService.update(id, updateAgentTypeDto);
    }

    @Delete(':id')
    @Roles('super_admin')
    remove(@Param('id') id: string) {
        return this.agentTypesService.remove(id);
    }
}
