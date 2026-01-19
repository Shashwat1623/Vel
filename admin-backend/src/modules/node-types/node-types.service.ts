import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '../../db/drizzle.module';
import { systemNodeTypes } from '../../db/schema';
import { NodeTypeResponseDto, NodeTypeByCategoryDto } from './dto';

@Injectable()
export class NodeTypesService {
  constructor(@Inject(DRIZZLE) private db: DrizzleDB) {}

  async findAll(): Promise<NodeTypeResponseDto[]> {
    const nodeTypes = await this.db
      .select()
      .from(systemNodeTypes)
      .where(eq(systemNodeTypes.isActive, true))
      .orderBy(systemNodeTypes.category, systemNodeTypes.displayName);

    return nodeTypes.map(this.mapToDto);
  }

  async findMvp(): Promise<NodeTypeResponseDto[]> {
    const nodeTypes = await this.db
      .select()
      .from(systemNodeTypes)
      .where(and(eq(systemNodeTypes.isActive, true), eq(systemNodeTypes.isMvp, true)))
      .orderBy(systemNodeTypes.category, systemNodeTypes.displayName);

    return nodeTypes.map(this.mapToDto);
  }

  async findByCategory(): Promise<NodeTypeByCategoryDto[]> {
    const nodeTypes = await this.db
      .select()
      .from(systemNodeTypes)
      .where(eq(systemNodeTypes.isActive, true))
      .orderBy(systemNodeTypes.category, systemNodeTypes.displayName);

    const categoryMap = new Map<string, NodeTypeResponseDto[]>();

    for (const nt of nodeTypes) {
      const dto = this.mapToDto(nt);
      if (!categoryMap.has(nt.category)) {
        categoryMap.set(nt.category, []);
      }
      categoryMap.get(nt.category)!.push(dto);
    }

    const result: NodeTypeByCategoryDto[] = [];
    for (const [category, nodeTypes] of categoryMap) {
      result.push({ category, nodeTypes });
    }

    return result;
  }

  async findOne(nodeType: string): Promise<NodeTypeResponseDto> {
    const [result] = await this.db
      .select()
      .from(systemNodeTypes)
      .where(
        and(eq(systemNodeTypes.nodeType, nodeType), eq(systemNodeTypes.isActive, true)),
      )
      .limit(1);

    if (!result) {
      throw new NotFoundException(`Node type "${nodeType}" not found`);
    }

    return this.mapToDto(result);
  }

  private mapToDto(nt: typeof systemNodeTypes.$inferSelect): NodeTypeResponseDto {
    return {
      nodeType: nt.nodeType,
      displayName: nt.displayName,
      description: nt.description ?? undefined,
      category: nt.category,
      complexity: nt.complexity ?? 'medium',
      icon: nt.icon ?? 'default',
      color: nt.color ?? '#6366f1',
      configSchema: (nt.configSchema as Record<string, any>) ?? undefined,
      inputSchema: (nt.inputSchema as Record<string, any>) ?? undefined,
      outputSchema: (nt.outputSchema as Record<string, any>) ?? undefined,
      inputPorts: (nt.inputPorts as any[]) ?? [],
      outputPorts: (nt.outputPorts as any[]) ?? [],
      requiredStateFields: (nt.requiredStateFields as string[]) ?? [],
      outputStateFields: (nt.outputStateFields as string[]) ?? [],
      supportsConditionalRouting: nt.supportsConditionalRouting ?? false,
      routingOutputs: (nt.routingOutputs as string[]) ?? [],
      isEntryPoint: nt.isEntryPoint ?? false,
      isTerminal: nt.isTerminal ?? false,
      maxInstances: nt.maxInstances ?? undefined,
      requiresConnector: nt.requiresConnector ?? undefined,
      supportsStreaming: nt.supportsStreaming ?? false,
      defaultTimeoutMs: nt.defaultTimeoutMs ?? 30000,
      isMvp: nt.isMvp ?? false,
    };
  }
}
