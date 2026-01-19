import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { eq, desc, ilike, or, sql, and, inArray } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '../../db/drizzle.module';
import { agents } from '../../db/schema';
import { CreateAgentDto } from './dto/create-agent.dto';
import { UpdateAgentDto } from './dto/update-agent.dto';
import { AuditService } from '../audit/audit.service';
import { UserAgentAccessService } from '../users/user-agent-access.service';

@Injectable()
export class AgentsService {
  constructor(
    @Inject(DRIZZLE) private db: DrizzleDB,
    private auditService: AuditService,
    private userAgentAccessService: UserAgentAccessService,
  ) { }

  async create(createAgentDto: CreateAgentDto, userId: string, organizationId: string): Promise<any> {
    const newAgents = await this.db.insert(agents).values({
      name: createAgentDto.name,
      description: createAgentDto.description,
      tags: createAgentDto.tags || [],
      isActive: true,
      createdBy: userId,
      organizationId,
      agentTypeId: createAgentDto.agentTypeId,
      type: createAgentDto.type || 'INTAKE',
      config: createAgentDto.config || {},
      published: createAgentDto.published || false,
      llmProvider: createAgentDto.llmProvider,
      llmModel: createAgentDto.llmModel,
      llmTemperature: createAgentDto.llmTemperature?.toString(),
    }).returning();

    const agent = newAgents[0];

    await this.auditService.log({
      agentId: agent.id,
      userId,
      organizationId,
      action: 'agent_created',
      resourceType: 'agent',
      resourceId: agent.id,
      details: { name: agent.name, type: agent.type },
    });

    return agent;
  }

  async findAll(query?: {
    search?: string;
    isActive?: boolean;
    page?: number;
    limit?: number;
    type?: string;
  }, organizationId?: string, userId?: string, userRole?: string): Promise<{ data: any[]; total: number; page: number; limit: number }> {
    const page = query?.page || 1;
    const limit = query?.limit || 20;
    const offset = (page - 1) * limit;

    if (!organizationId) {
      return { data: [], total: 0, page, limit };
    }

    let allowedAgentIds: string[] | null = null;
    if (userRole === 'viewer' && userId) {
      allowedAgentIds = await this.userAgentAccessService.getUserAgentAccess(userId);
      if (allowedAgentIds.length === 0) {
        return { data: [], total: 0, page, limit };
      }
    }

    const conditions = [
      eq(agents.organizationId, organizationId)
    ];

    if (allowedAgentIds !== null) {
      conditions.push(inArray(agents.id, allowedAgentIds));
    }

    if (query?.search) {
      const searchCondition = or(
        ilike(agents.name, `%${query.search}%`),
        ilike(agents.description, `%${query.search}%`)
      );
      if (searchCondition) conditions.push(searchCondition);
    }

    if (query?.isActive !== undefined) {
      conditions.push(eq(agents.isActive, query.isActive));
    }

    if (query?.type) {
      conditions.push(eq(agents.type as any, query.type)); // Cast needed if enum type mismatch in ORM inference
    }

    const whereClause = and(...conditions);

    const [agentList, countResult] = await Promise.all([
      this.db.query.agents.findMany({
        where: whereClause,
        orderBy: desc(agents.createdAt),
        limit: limit,
        offset: offset,
        with: {
          agentType: true
        }
      }),
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(agents)
        .where(whereClause),
    ]);

    return {
      data: agentList,
      total: Number(countResult[0]?.count || 0),
      page,
      limit,
    };
  }

  async findOne(id: string, organizationId?: string): Promise<any> {
    const conditions = [
      eq(agents.id, id),
      organizationId ? eq(agents.organizationId, organizationId) : undefined
    ].filter(Boolean);

    const agentList = await this.db.query.agents.findMany({
      where: and(...conditions),
      limit: 1,
      with: {
        agentType: true,
      },
    });

    if (agentList.length === 0) {
      throw new NotFoundException(`Agent with ID ${id} not found`);
    }

    return agentList[0];
  }

  async update(id: string, updateAgentDto: UpdateAgentDto, userId: string, organizationId?: string): Promise<any> {
    const agent = await this.findOne(id, organizationId);

    const updateData: any = { updatedAt: new Date() };

    if (updateAgentDto.name !== undefined) updateData.name = updateAgentDto.name;
    if (updateAgentDto.description !== undefined) updateData.description = updateAgentDto.description;
    if (updateAgentDto.tags !== undefined) updateData.tags = updateAgentDto.tags;
    if (updateAgentDto.isActive !== undefined) updateData.isActive = updateAgentDto.isActive;
    if (updateAgentDto.agentTypeId !== undefined) updateData.agentTypeId = updateAgentDto.agentTypeId;
    if (updateAgentDto.type !== undefined) updateData.type = updateAgentDto.type;
    if (updateAgentDto.config !== undefined) updateData.config = updateAgentDto.config;
    if (updateAgentDto.published !== undefined) updateData.published = updateAgentDto.published;
    if (updateAgentDto.llmModel !== undefined) updateData.llmModel = updateAgentDto.llmModel;
    if (updateAgentDto.llmProvider !== undefined) updateData.llmProvider = updateAgentDto.llmProvider;
    if (updateAgentDto.llmTemperature !== undefined) updateData.llmTemperature = updateAgentDto.llmTemperature;

    await this.db
      .update(agents)
      .set(updateData)
      .where(eq(agents.id, id));

    await this.auditService.log({
      agentId: id,
      userId,
      organizationId: agent.organizationId,
      action: 'agent_updated',
      resourceType: 'agent',
      resourceId: id,
      details: { changes: Object.keys(updateData) },
    });

    return this.findOne(id);
  }

  async remove(id: string, userId: string, organizationId?: string): Promise<void> {
    const agent = await this.findOne(id, organizationId);

    await this.auditService.log({
      agentId: id,
      userId,
      organizationId: agent.organizationId,
      action: 'agent_deleted',
      resourceType: 'agent',
      resourceId: id,
      details: { name: agent.name },
    });

    await this.db.delete(agents).where(eq(agents.id, id));
  }

  async updateLastUsedAt(id: string): Promise<void> {
    await this.db
      .update(agents)
      .set({
        lastUsedAt: new Date(),
        queryCount: sql`${agents.queryCount} + 1`,
      })
      .where(eq(agents.id, id));
  }
}
