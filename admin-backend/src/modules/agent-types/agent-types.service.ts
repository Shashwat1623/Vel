import { Injectable, Inject, NotFoundException, ConflictException } from '@nestjs/common';
import { CreateAgentTypeDto } from './dto/create-agent-type.dto';
import { UpdateAgentTypeDto } from './dto/update-agent-type.dto';
import { DRIZZLE, DrizzleDB } from '../../db/drizzle.module';
import { agentTypes } from '../../db/schema';
import { eq } from 'drizzle-orm';

@Injectable()
export class AgentTypesService {
    constructor(@Inject(DRIZZLE) private db: DrizzleDB) { }

    async create(createAgentTypeDto: CreateAgentTypeDto) {
        // Check if code already exists
        const existing = await this.db
            .select()
            .from(agentTypes)
            .where(eq(agentTypes.code, createAgentTypeDto.code));

        if (existing.length > 0) {
            throw new ConflictException(`Agent type with code '${createAgentTypeDto.code}' already exists`);
        }

        const [agentType] = await this.db
            .insert(agentTypes)
            .values(createAgentTypeDto)
            .returning();

        return agentType;
    }

    async findAll() {
        return this.db.select().from(agentTypes);
    }

    async findActive() {
        return this.db.select().from(agentTypes).where(eq(agentTypes.isActive, true));
    }

    async findOne(id: string) {
        const [agentType] = await this.db
            .select()
            .from(agentTypes)
            .where(eq(agentTypes.id, id));

        if (!agentType) {
            throw new NotFoundException(`Agent type with ID ${id} not found`);
        }

        return agentType;
    }

    async findByCode(code: string) {
        const [agentType] = await this.db
            .select()
            .from(agentTypes)
            .where(eq(agentTypes.code, code));

        return agentType;
    }

    async update(id: string, updateAgentTypeDto: UpdateAgentTypeDto) {
        // If updating code, check for conflicts
        if (updateAgentTypeDto.code) {
            const existing = await this.db
                .select()
                .from(agentTypes)
                .where(eq(agentTypes.code, updateAgentTypeDto.code));

            if (existing.length > 0 && existing[0].id !== id) {
                throw new ConflictException(`Agent type with code '${updateAgentTypeDto.code}' already exists`);
            }
        }

        const [agentType] = await this.db
            .update(agentTypes)
            .set({ ...updateAgentTypeDto, updatedAt: new Date() })
            .where(eq(agentTypes.id, id))
            .returning();

        if (!agentType) {
            throw new NotFoundException(`Agent type with ID ${id} not found`);
        }

        return agentType;
    }

    async remove(id: string) {
        const [agentType] = await this.db
            .delete(agentTypes)
            .where(eq(agentTypes.id, id))
            .returning();

        if (!agentType) {
            throw new NotFoundException(`Agent type with ID ${id} not found`);
        }

        return agentType;
    }
}
