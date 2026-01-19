import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { DRIZZLE, DrizzleDB } from '../../db/drizzle.module';
import { organizations } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class OrganizationsService {
  constructor(
    @Inject(DRIZZLE) private db: DrizzleDB,
    private auditService: AuditService,
  ) { }

  async create(createOrganizationDto: CreateOrganizationDto, userId?: string) {
    const [org] = await this.db.insert(organizations).values(createOrganizationDto).returning();

    if (userId) {
      await this.auditService.log({
        userId,
        organizationId: null,
        action: 'config_updated',
        resourceType: 'organization',
        resourceId: org.id,
        details: { action: 'created', name: org.name },
      });
    }

    return org;
  }

  async findAll() {
    return this.db.select().from(organizations);
  }

  async findOne(id: string) {
    const [org] = await this.db.select().from(organizations).where(eq(organizations.id, id));
    if (!org) {
      throw new NotFoundException(`Organization with ID ${id} not found`);
    }
    return org;
  }

  async update(id: string, updateOrganizationDto: UpdateOrganizationDto, userId?: string) {
    const [org] = await this.db.update(organizations)
      .set({ ...updateOrganizationDto, updatedAt: new Date() })
      .where(eq(organizations.id, id))
      .returning();

    if (!org) {
      throw new NotFoundException(`Organization with ID ${id} not found`);
    }

    if (userId) {
      await this.auditService.log({
        userId,
        organizationId: null,
        action: 'config_updated',
        resourceType: 'organization',
        resourceId: id,
        details: { action: 'updated', changes: Object.keys(updateOrganizationDto) },
      });
    }

    return org;
  }

  async remove(id: string, userId?: string) {
    const [org] = await this.db.delete(organizations).where(eq(organizations.id, id)).returning();
    if (!org) {
      throw new NotFoundException(`Organization with ID ${id} not found`);
    }

    if (userId) {
      await this.auditService.log({
        userId,
        organizationId: null,
        action: 'config_updated',
        resourceType: 'organization',
        resourceId: id,
        details: { action: 'deleted', name: org.name },
      });
    }

    return org;
  }

  // SA-004: Suspend Organization
  async suspend(id: string, reason: string, userId?: string) {
    const org = await this.findOne(id);

    if (org.status === 'suspended') {
      throw new BadRequestException('Organization is already suspended');
    }

    const [updated] = await this.db.update(organizations)
      .set({
        status: 'suspended',
        suspendedAt: new Date(),
        suspendedReason: reason,
        updatedAt: new Date(),
      })
      .where(eq(organizations.id, id))
      .returning();

    if (userId) {
      await this.auditService.log({
        userId,
        organizationId: null,
        action: 'config_updated',
        resourceType: 'organization',
        resourceId: id,
        details: { action: 'suspended', reason },
      });
    }

    return updated;
  }

  // SA-004: Reactivate Organization
  async reactivate(id: string, userId?: string) {
    const org = await this.findOne(id);

    if (org.status !== 'suspended') {
      throw new BadRequestException('Organization is not suspended');
    }

    const [updated] = await this.db.update(organizations)
      .set({
        status: 'active',
        suspendedAt: null,
        suspendedReason: null,
        updatedAt: new Date(),
      })
      .where(eq(organizations.id, id))
      .returning();

    if (userId) {
      await this.auditService.log({
        userId,
        organizationId: null,
        action: 'config_updated',
        resourceType: 'organization',
        resourceId: id,
        details: { action: 'reactivated' },
      });
    }

    return updated;
  }

  // SA-002: Update Allowed Agent Types
  async setAllowedAgentTypes(id: string, agentTypeIds: string[], userId?: string) {
    const [updated] = await this.db.update(organizations)
      .set({
        allowedAgentTypes: agentTypeIds,
        updatedAt: new Date(),
      })
      .where(eq(organizations.id, id))
      .returning();

    if (!updated) {
      throw new NotFoundException(`Organization with ID ${id} not found`);
    }

    if (userId) {
      await this.auditService.log({
        userId,
        organizationId: null,
        action: 'config_updated',
        resourceType: 'organization',
        resourceId: id,
        details: { action: 'updated_agent_types', types: agentTypeIds },
      });
    }

    return updated;
  }
}
