/**
 * Workflow Types for Dynamic Workflow Builder
 */

// Node Categories
export type NodeCategory =
  | 'trigger'
  | 'input'
  | 'ai_llm'
  | 'logic'
  | 'data'
  | 'integration'
  | 'document'
  | 'communication'
  | 'human_handoff'
  | 'training'
  | 'analytics'
  | 'security'
  | 'utility';

// Node Complexity Levels
export type NodeComplexity = 'low' | 'medium' | 'high';

// Workflow Status
export type WorkflowStatus = 'draft' | 'testing' | 'published' | 'archived';

// Port Definition
export interface PortDefinition {
  name: string;
  type: string;
  description?: string;
  required?: boolean;
  default?: any;
}

// Node Type Definition (from backend registry)
export interface NodeType {
  nodeType: string;
  displayName: string;
  description: string;
  category: NodeCategory;
  complexity: NodeComplexity;
  icon: string;
  color: string;
  configSchema: Record<string, any>;
  inputPorts: PortDefinition[];
  outputPorts: PortDefinition[];
  outputStateFields: string[];
  isEntryPoint: boolean;
  isTerminal: boolean;
  requiresCredentials: boolean;
  credentialTypes: string[];
  isMvp: boolean;
}

// Node Types grouped by category
export interface NodeTypesByCategory {
  category: NodeCategory;
  displayName: string;
  nodeTypes: NodeType[];
}

// Workflow Node (instance in a workflow)
export interface WorkflowNode {
  id: string;
  workflowId: string;
  nodeKey: string;
  nodeType: string;
  name: string;
  config: Record<string, any>;
  positionX: number;
  positionY: number;
  isEnabled: boolean;
  connectorId?: string | null;
  createdAt: string;
  updatedAt: string;
}

// Workflow Edge (connection between nodes)
export interface WorkflowEdge {
  id: string;
  workflowId: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourcePort: string;
  targetPort: string;
  condition?: string | null;
  priority: number;
  createdAt: string;
}

// Workflow Definition
export interface Workflow {
  id: string;
  agentId: string;
  name: string;
  description?: string;
  version: number;
  status: WorkflowStatus;
  entryNodeId?: string | null;
  config: Record<string, any>;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  nodes?: WorkflowNode[];
  edges?: WorkflowEdge[];
}

// Connector Types
export type ConnectorType = 'database' | 'rest_api' | 'graphql' | 'email' | 'storage' | 'custom';

// Connector Definition
export interface Connector {
  id: string;
  agentId: string;
  name: string;
  type: ConnectorType;
  config: Record<string, any>;
  isActive: boolean;
  lastTestedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

// DTOs for API requests

export interface CreateWorkflowDto {
  name: string;
  description?: string;
  config?: Record<string, any>;
}

export interface UpdateWorkflowDto {
  name?: string;
  description?: string;
  config?: Record<string, any>;
}

export interface CreateNodeDto {
  nodeType: string;
  nodeKey: string;
  displayName?: string;
  config?: Record<string, any>;
  positionX: number;
  positionY: number;
  connectorId?: string;
}

export interface UpdateNodeDto {
  displayName?: string;
  config?: Record<string, any>;
  positionX?: number;
  positionY?: number;
  isEnabled?: boolean;
  connectorId?: string | null;
}

export interface CreateEdgeDto {
  sourceNodeId: string;
  targetNodeId: string;
  sourcePort?: string;
  targetPort?: string;
  condition?: string;
  priority?: number;
}

export interface SaveGraphDto {
  nodes: Array<{
    id?: string;
    nodeType: string;
    nodeKey: string;
    displayName?: string;
    config?: Record<string, any>;
    positionX: number;
    positionY: number;
    isEnabled?: boolean;
    connectorId?: string | null;
  }>;
  edges: Array<{
    id?: string;
    sourceNodeId: string;
    targetNodeId: string;
    sourcePort?: string;
    targetPort?: string;
    condition?: string;
    priority?: number;
  }>;
  deletedNodeIds?: string[];
  deletedEdgeIds?: string[];
}

export interface CreateConnectorDto {
  name: string;
  type: ConnectorType;
  config: Record<string, any>;
  credentials?: Record<string, any>;
}

export interface UpdateConnectorDto {
  name?: string;
  config?: Record<string, any>;
  credentials?: Record<string, any>;
  isActive?: boolean;
}

export interface TestConnectorDto {
  credentials?: Record<string, any>;
}

// Validation Result
export interface ValidationResult {
  valid: boolean;
  isValid?: boolean; // Backend uses isValid
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  code: string;
  message: string;
  nodeId?: string;
  nodeKey?: string; // Backend uses nodeKey
  field?: string;
}

export interface ValidationWarning {
  code: string;
  message: string;
  nodeId?: string;
}

// Workflow Execution Types
export type ExecutionStatus = 'running' | 'completed' | 'failed' | 'paused' | 'cancelled';

export interface WorkflowExecution {
  id: string;
  workflowId: string;
  agentId: string;
  sessionId: string;
  threadId?: string;
  status: ExecutionStatus;
  startedAt: string;
  completedAt?: string;
  currentNodeId?: string;
  inputData: Record<string, any>;
  outputData?: Record<string, any>;
  errorMessage?: string;
}

export interface NodeExecution {
  id: string;
  executionId: string;
  nodeId: string;
  nodeType: string;
  status: ExecutionStatus;
  startedAt: string;
  completedAt?: string;
  inputState: Record<string, any>;
  outputState?: Record<string, any>;
  errorMessage?: string;
  durationMs?: number;
}

// Execution Events (for streaming)
export type ExecutionEventType =
  | 'execution_started'
  | 'node_started'
  | 'node_completed'
  | 'node_error'
  | 'token_stream'
  | 'execution_complete'
  | 'execution_error'
  | 'awaiting_input';

export interface ExecutionEvent {
  eventType: ExecutionEventType;
  timestamp: string;
  nodeId?: string;
  nodeType?: string;
  data?: Record<string, any>;
  token?: string;
  error?: string;
}

// React Flow Compatible Types (for graph editor)
export interface ReactFlowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: {
    workflowNode: WorkflowNode;
    nodeType: NodeType;
    isSelected?: boolean;
    isValid?: boolean;
    validationErrors?: ValidationError[];
  };
}

export interface ReactFlowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  type?: string;
  animated?: boolean;
  data?: {
    workflowEdge: WorkflowEdge;
    condition?: string;
  };
}
