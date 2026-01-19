import { Injectable, Inject } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '../../db/drizzle.module';
import {
  agentWorkflows,
  workflowNodes,
  workflowEdges,
  systemNodeTypes,
} from '../../db/schema';
import { ValidationResultDto, ValidationErrorDto } from './dto';

interface NodeInfo {
  id: string;
  nodeKey: string;
  nodeType: string;
  isEnabled: boolean | null;
  connectorId?: string | null;
}

interface EdgeInfo {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourcePort: string | null;
  edgeType: 'default' | 'conditional' | 'error' | null;
}

interface NodeTypeInfo {
  nodeType: string;
  isEntryPoint: boolean;
  isTerminal: boolean;
  requiresConnector?: string;
  inputPorts: any[];
  outputPorts: any[];
  supportsConditionalRouting: boolean;
}

@Injectable()
export class WorkflowValidationService {
  constructor(@Inject(DRIZZLE) private db: DrizzleDB) { }

  async validateWorkflow(workflowId: string): Promise<ValidationResultDto> {
    const errors: ValidationErrorDto[] = [];
    const warnings: ValidationErrorDto[] = [];

    // Load workflow data
    const [workflow] = await this.db
      .select()
      .from(agentWorkflows)
      .where(eq(agentWorkflows.id, workflowId))
      .limit(1);

    if (!workflow) {
      errors.push({
        code: 'WORKFLOW_NOT_FOUND',
        message: 'Workflow not found',
        severity: 'error',
      });
      return { isValid: false, errors, warnings };
    }

    const nodes = await this.db
      .select({
        id: workflowNodes.id,
        nodeKey: workflowNodes.nodeKey,
        nodeType: workflowNodes.nodeType,
        isEnabled: workflowNodes.isEnabled,
        connectorId: workflowNodes.connectorId,
      })
      .from(workflowNodes)
      .where(eq(workflowNodes.workflowId, workflowId));

    const edges = await this.db
      .select({
        id: workflowEdges.id,
        sourceNodeId: workflowEdges.sourceNodeId,
        targetNodeId: workflowEdges.targetNodeId,
        sourcePort: workflowEdges.sourcePort,
        edgeType: workflowEdges.edgeType,
      })
      .from(workflowEdges)
      .where(eq(workflowEdges.workflowId, workflowId));

    // Load node type definitions
    const nodeTypeNames = [...new Set(nodes.map((n) => n.nodeType))];
    const nodeTypeDefs =
      nodeTypeNames.length > 0
        ? await this.db
          .select({
            nodeType: systemNodeTypes.nodeType,
            isEntryPoint: systemNodeTypes.isEntryPoint,
            isTerminal: systemNodeTypes.isTerminal,
            requiresConnector: systemNodeTypes.requiresConnector,
            inputPorts: systemNodeTypes.inputPorts,
            outputPorts: systemNodeTypes.outputPorts,
            supportsConditionalRouting: systemNodeTypes.supportsConditionalRouting,
          })
          .from(systemNodeTypes)
          .where(eq(systemNodeTypes.isActive, true))
        : [];

    const nodeTypeMap = new Map<string, NodeTypeInfo>(
      nodeTypeDefs.map((nt) => [nt.nodeType, nt as NodeTypeInfo]),
    );

    // Run all validations
    this.validateEmptyWorkflow(nodes, errors);
    this.validateEntryPoint(nodes, nodeTypeMap, workflow.entryNodeId, errors);
    this.validateTerminalNodes(nodes, edges, nodeTypeMap, errors, warnings);
    this.validateCycles(nodes, edges, errors);
    this.validateReachability(nodes, edges, workflow.entryNodeId, errors, warnings);
    this.validateNodeTypes(nodes, nodeTypeMap, errors);
    this.validateConnectorRequirements(nodes, nodeTypeMap, errors);
    this.validateEdgeConnections(nodes, edges, errors);

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  private validateEmptyWorkflow(
    nodes: NodeInfo[],
    errors: ValidationErrorDto[],
  ): void {
    const enabledNodes = nodes.filter((n) => n.isEnabled !== false);
    if (enabledNodes.length === 0) {
      errors.push({
        code: 'EMPTY_WORKFLOW',
        message: 'Workflow has no enabled nodes',
        severity: 'error',
      });
    }
  }

  private validateEntryPoint(
    nodes: NodeInfo[],
    nodeTypeMap: Map<string, NodeTypeInfo>,
    entryNodeId: string | null,
    errors: ValidationErrorDto[],
  ): void {
    const enabledNodes = nodes.filter((n) => n.isEnabled !== false);

    // Find nodes that are marked as entry points
    const entryPointNodes = enabledNodes.filter((n) => {
      const nodeType = nodeTypeMap.get(n.nodeType);
      return nodeType?.isEntryPoint;
    });

    if (entryPointNodes.length === 0) {
      errors.push({
        code: 'NO_ENTRY_POINT',
        message: 'Workflow must have at least one trigger node',
        severity: 'error',
      });
    }

    if (entryPointNodes.length > 1) {
      errors.push({
        code: 'MULTIPLE_ENTRY_POINTS',
        message: `Workflow has ${entryPointNodes.length} entry points. Consider using a single trigger.`,
        severity: 'error',
      });
    }

    // Validate entryNodeId is set and valid
    if (!entryNodeId) {
      if (entryPointNodes.length === 1) {
        // This is a warning - we can auto-set it
        errors.push({
          code: 'ENTRY_NODE_NOT_SET',
          message: 'Entry node ID is not set on workflow',
          nodeKey: entryPointNodes[0].nodeKey,
          severity: 'error',
        });
      }
    } else {
      const entryNode = enabledNodes.find((n) => n.id === entryNodeId);
      if (!entryNode) {
        errors.push({
          code: 'INVALID_ENTRY_NODE',
          message: 'Entry node ID references a non-existent or disabled node',
          severity: 'error',
        });
      }
    }
  }

  private validateTerminalNodes(
    nodes: NodeInfo[],
    edges: EdgeInfo[],
    nodeTypeMap: Map<string, NodeTypeInfo>,
    errors: ValidationErrorDto[],
    warnings: ValidationErrorDto[],
  ): void {
    const enabledNodes = nodes.filter((n) => n.isEnabled !== false);
    const nodeIds = new Set(enabledNodes.map((n) => n.id));

    // Find nodes with no outgoing edges (excluding terminal nodes)
    const nodesWithOutgoing = new Set(edges.map((e) => e.sourceNodeId));

    for (const node of enabledNodes) {
      const nodeType = nodeTypeMap.get(node.nodeType);

      if (!nodesWithOutgoing.has(node.id)) {
        // This node has no outgoing edges
        if (nodeType && !nodeType.isTerminal) {
          errors.push({
            code: 'DEAD_END_NODE',
            message: `Node "${node.nodeKey}" has no outgoing connections and is not a terminal node`,
            nodeKey: node.nodeKey,
            severity: 'error',
          });
        }
      }
    }

    // Check if there's at least one terminal node or node without outgoing edges
    const terminalNodes = enabledNodes.filter((n) => {
      const nodeType = nodeTypeMap.get(n.nodeType);
      return nodeType?.isTerminal || !nodesWithOutgoing.has(n.id);
    });

    if (terminalNodes.length === 0 && enabledNodes.length > 0) {
      errors.push({
        code: 'NO_TERMINAL_PATH',
        message: 'Workflow has no clear end point (terminal node)',
        severity: 'error',
      });
    }
  }

  private validateCycles(
    nodes: NodeInfo[],
    edges: EdgeInfo[],
    errors: ValidationErrorDto[],
  ): void {
    const enabledNodes = nodes.filter((n) => n.isEnabled !== false);
    const nodeIds = new Set(enabledNodes.map((n) => n.id));
    const nodeKeyMap = new Map(enabledNodes.map((n) => [n.id, n.nodeKey]));

    // Build adjacency list
    const adjacency = new Map<string, string[]>();
    for (const node of enabledNodes) {
      adjacency.set(node.id, []);
    }
    for (const edge of edges) {
      if (nodeIds.has(edge.sourceNodeId) && nodeIds.has(edge.targetNodeId)) {
        adjacency.get(edge.sourceNodeId)!.push(edge.targetNodeId);
      }
    }

    // DFS for cycle detection
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    const cyclePath: string[] = [];

    const hasCycle = (nodeId: string): boolean => {
      visited.add(nodeId);
      recursionStack.add(nodeId);
      cyclePath.push(nodeId);

      for (const neighbor of adjacency.get(nodeId) || []) {
        if (!visited.has(neighbor)) {
          if (hasCycle(neighbor)) {
            return true;
          }
        } else if (recursionStack.has(neighbor)) {
          // Found cycle
          cyclePath.push(neighbor);
          return true;
        }
      }

      cyclePath.pop();
      recursionStack.delete(nodeId);
      return false;
    };

    for (const node of enabledNodes) {
      if (!visited.has(node.id)) {
        if (hasCycle(node.id)) {
          // Extract cycle from path
          const cycleStart = cyclePath[cyclePath.length - 1];
          const cycleStartIndex = cyclePath.indexOf(cycleStart);
          const cycleNodes = cyclePath
            .slice(cycleStartIndex, -1)
            .map((id) => nodeKeyMap.get(id) || id);

          errors.push({
            code: 'CYCLE_DETECTED',
            message: `Cycle detected: ${cycleNodes.join(' → ')} → ${nodeKeyMap.get(cycleStart)}`,
            severity: 'error',
          });
          break; // Only report first cycle found
        }
      }
    }
  }

  private validateReachability(
    nodes: NodeInfo[],
    edges: EdgeInfo[],
    entryNodeId: string | null,
    errors: ValidationErrorDto[],
    warnings: ValidationErrorDto[],
  ): void {
    const enabledNodes = nodes.filter((n) => n.isEnabled !== false);

    if (!entryNodeId || enabledNodes.length === 0) {
      return; // Can't check reachability without entry point
    }

    const nodeIds = new Set(enabledNodes.map((n) => n.id));
    const nodeKeyMap = new Map(enabledNodes.map((n) => [n.id, n.nodeKey]));

    // Build adjacency list
    const adjacency = new Map<string, string[]>();
    for (const node of enabledNodes) {
      adjacency.set(node.id, []);
    }
    for (const edge of edges) {
      if (nodeIds.has(edge.sourceNodeId) && nodeIds.has(edge.targetNodeId)) {
        adjacency.get(edge.sourceNodeId)!.push(edge.targetNodeId);
      }
    }

    // BFS from entry node
    const reachable = new Set<string>();
    const queue = [entryNodeId];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (reachable.has(current)) continue;
      reachable.add(current);

      for (const neighbor of adjacency.get(current) || []) {
        if (!reachable.has(neighbor)) {
          queue.push(neighbor);
        }
      }
    }

    // Find unreachable nodes
    const unreachable = enabledNodes.filter((n) => !reachable.has(n.id));

    if (unreachable.length > 0) {
      for (const node of unreachable) {
        errors.push({
          code: 'UNREACHABLE_NODE',
          message: `Node "${node.nodeKey}" is not reachable from any trigger node`,
          nodeKey: node.nodeKey,
          severity: 'error',
        });
      }
    }
  }

  private validateNodeTypes(
    nodes: NodeInfo[],
    nodeTypeMap: Map<string, NodeTypeInfo>,
    errors: ValidationErrorDto[],
  ): void {
    for (const node of nodes) {
      if (!nodeTypeMap.has(node.nodeType)) {
        errors.push({
          code: 'UNKNOWN_NODE_TYPE',
          message: `Node "${node.nodeKey}" uses unknown node type "${node.nodeType}"`,
          nodeKey: node.nodeKey,
          severity: 'error',
        });
      }
    }
  }

  private validateConnectorRequirements(
    nodes: NodeInfo[],
    nodeTypeMap: Map<string, NodeTypeInfo>,
    errors: ValidationErrorDto[],
  ): void {
    const enabledNodes = nodes.filter((n) => n.isEnabled !== false);

    for (const node of enabledNodes) {
      const nodeType = nodeTypeMap.get(node.nodeType);
      if (nodeType?.requiresConnector && !node.connectorId) {
        errors.push({
          code: 'MISSING_CONNECTOR',
          message: `Node "${node.nodeKey}" requires a ${nodeType.requiresConnector} connector`,
          nodeKey: node.nodeKey,
          severity: 'error',
        });
      }
    }
  }

  private validateEdgeConnections(
    nodes: NodeInfo[],
    edges: EdgeInfo[],
    errors: ValidationErrorDto[],
  ): void {
    const enabledNodes = nodes.filter((n) => n.isEnabled !== false);
    const nodeIds = new Set(enabledNodes.map((n) => n.id));
    const nodeKeyMap = new Map(enabledNodes.map((n) => [n.id, n.nodeKey]));

    for (const edge of edges) {
      // Check source node exists
      if (!nodeIds.has(edge.sourceNodeId)) {
        errors.push({
          code: 'INVALID_EDGE_SOURCE',
          message: 'Edge references non-existent or disabled source node',
          edgeId: edge.id,
          severity: 'error',
        });
      }

      // Check target node exists
      if (!nodeIds.has(edge.targetNodeId)) {
        errors.push({
          code: 'INVALID_EDGE_TARGET',
          message: 'Edge references non-existent or disabled target node',
          edgeId: edge.id,
          severity: 'error',
        });
      }

      // Check self-loop
      if (edge.sourceNodeId === edge.targetNodeId) {
        errors.push({
          code: 'SELF_LOOP',
          message: `Self-loop detected on node "${nodeKeyMap.get(edge.sourceNodeId)}"`,
          nodeKey: nodeKeyMap.get(edge.sourceNodeId),
          edgeId: edge.id,
          severity: 'error',
        });
      }
    }
  }

  // Individual validation methods for API use
  validateDAG(
    nodes: { id: string; nodeKey: string }[],
    edges: { sourceNodeId: string; targetNodeId: string }[],
  ): ValidationErrorDto[] {
    const errors: ValidationErrorDto[] = [];
    const nodeIds = new Set(nodes.map((n) => n.id));
    const nodeKeyMap = new Map(nodes.map((n) => [n.id, n.nodeKey]));

    // Build adjacency list
    const adjacency = new Map<string, string[]>();
    for (const node of nodes) {
      adjacency.set(node.id, []);
    }
    for (const edge of edges) {
      if (nodeIds.has(edge.sourceNodeId) && nodeIds.has(edge.targetNodeId)) {
        adjacency.get(edge.sourceNodeId)!.push(edge.targetNodeId);
      }
    }

    // DFS for cycle detection
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const hasCycle = (nodeId: string): boolean => {
      visited.add(nodeId);
      recursionStack.add(nodeId);

      for (const neighbor of adjacency.get(nodeId) || []) {
        if (!visited.has(neighbor)) {
          if (hasCycle(neighbor)) return true;
        } else if (recursionStack.has(neighbor)) {
          errors.push({
            code: 'CYCLE_DETECTED',
            message: `Cycle detected involving node "${nodeKeyMap.get(neighbor)}"`,
            nodeKey: nodeKeyMap.get(neighbor),
            severity: 'error',
          });
          return true;
        }
      }

      recursionStack.delete(nodeId);
      return false;
    };

    for (const node of nodes) {
      if (!visited.has(node.id)) {
        if (hasCycle(node.id)) break;
      }
    }

    return errors;
  }
}
