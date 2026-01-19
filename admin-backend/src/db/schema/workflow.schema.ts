import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  integer,
  jsonb,
  pgEnum,
  real,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { agents, adminUsers } from './core.schema';

// ============================================
// ENUMS
// ============================================

export const workflowStatusEnum = pgEnum('workflow_status', [
  'draft',
  'testing',
  'published',
  'archived',
]);

export const workflowTypeEnum = pgEnum('workflow_type', [
  'default',   // Uses existing static query pipeline
  'custom',    // Uses dynamic graph-based workflow
]);

export const nodeCategoryEnum = pgEnum('node_category', [
  'trigger',
  'input',
  'ai_llm',
  'logic',
  'data',
  'integration',
  'document',
  'communication',
  'human_handoff',
  'training',
  'analytics',
  'security',
  'utility',
]);

export const nodeComplexityEnum = pgEnum('node_complexity', [
  'low',
  'medium',
  'high',
]);

export const edgeTypeEnum = pgEnum('edge_type', [
  'default',
  'conditional',
  'error',
]);

export const connectorTypeEnum = pgEnum('connector_type', [
  'database',
  'rest_api',
  'graphql',
  'email',
  'slack',
  'whatsapp',
  'sms',
  'calendar',
  'storage',
  'custom',
]);

export const executionStatusEnum = pgEnum('execution_status', [
  'pending',
  'running',
  'paused',
  'completed',
  'failed',
  'cancelled',
]);

// ============================================
// SYSTEM NODE TYPES (Registry)
// ============================================

export const systemNodeTypes = pgTable('system_node_types', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Identification
  nodeType: varchar('node_type', { length: 100 }).notNull().unique(),
  displayName: varchar('display_name', { length: 255 }).notNull(),
  description: text('description'),
  category: nodeCategoryEnum('category').notNull(),
  complexity: nodeComplexityEnum('complexity').default('medium'),

  // UI
  icon: varchar('icon', { length: 50 }).default('default'),
  color: varchar('color', { length: 20 }).default('#6366f1'),

  // Schema
  configSchema: jsonb('config_schema'),               // JSON Schema for node configuration
  inputSchema: jsonb('input_schema'),                 // JSON Schema for input template
  outputSchema: jsonb('output_schema'),               // JSON Schema for output template
  inputPorts: jsonb('input_ports').default([]),       // [{name, type, required, description}]
  outputPorts: jsonb('output_ports').default([]),     // [{name, type, description}]

  // State requirements
  requiredStateFields: jsonb('required_state_fields').default([]),
  outputStateFields: jsonb('output_state_fields').default([]),

  // Routing
  supportsConditionalRouting: boolean('supports_conditional_routing').default(false),
  routingOutputs: jsonb('routing_outputs').default([]),

  // Constraints
  isEntryPoint: boolean('is_entry_point').default(false),
  isTerminal: boolean('is_terminal').default(false),
  maxInstances: integer('max_instances'),
  requiresConnector: connectorTypeEnum('requires_connector'),

  // Execution
  supportsStreaming: boolean('supports_streaming').default(false),
  defaultTimeoutMs: integer('default_timeout_ms').default(30000),

  // System flags
  isSystem: boolean('is_system').default(true),
  isActive: boolean('is_active').default(true),
  isMvp: boolean('is_mvp').default(false),

  // Timestamps
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  nodeTypeIdx: uniqueIndex('idx_system_node_types_type').on(table.nodeType),
  categoryIdx: index('idx_system_node_types_category').on(table.category),
  activeIdx: index('idx_system_node_types_active').on(table.isActive),
  mvpIdx: index('idx_system_node_types_mvp').on(table.isMvp),
}));

// ============================================
// AGENT WORKFLOWS
// ============================================

export const agentWorkflows = pgTable('agent_workflows', {
  id: uuid('id').defaultRandom().primaryKey(),
  agentId: uuid('agent_id').notNull().references(() => agents.id, { onDelete: 'cascade' }),

  // Identification
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),

  // Workflow type - default uses static pipeline, custom uses graph
  workflowType: workflowTypeEnum('workflow_type').default('custom'),

  // Versioning
  version: integer('version').default(1),
  parentVersionId: uuid('parent_version_id'), // Self-reference defined in relations

  // Lifecycle
  status: workflowStatusEnum('status').default('draft'),
  isLatest: boolean('is_latest').default(false), // Only one published workflow per agent can be latest

  // Graph structure
  entryNodeId: uuid('entry_node_id'), // Set after nodes created
  graphSnapshot: jsonb('graph_snapshot'), // Full export for backup/import

  // Settings
  settings: jsonb('settings').default({}), // timeout, retries, cost limits

  // Timestamps
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  createdBy: uuid('created_by').references(() => adminUsers.id),
}, (table) => ({
  agentIdIdx: index('idx_agent_workflows_agent_id').on(table.agentId),
  statusIdx: index('idx_agent_workflows_status').on(table.status),
  workflowTypeIdx: index('idx_agent_workflows_type').on(table.workflowType),
  isLatestIdx: index('idx_agent_workflows_is_latest').on(table.isLatest),
  uniqueNameVersion: uniqueIndex('unique_workflow_agent_name_version').on(
    table.agentId,
    table.name,
    table.version
  ),
}));

// ============================================
// WORKFLOW NODES
// ============================================

export const workflowNodes = pgTable('workflow_nodes', {
  id: uuid('id').defaultRandom().primaryKey(),
  workflowId: uuid('workflow_id').notNull().references(() => agentWorkflows.id, { onDelete: 'cascade' }),

  // Identification
  nodeKey: varchar('node_key', { length: 100 }).notNull(),
  nodeType: varchar('node_type', { length: 100 }).notNull(),

  // Display
  displayName: varchar('display_name', { length: 255 }),
  description: text('description'),
  positionX: real('position_x').default(0),
  positionY: real('position_y').default(0),

  // Configuration
  config: jsonb('config').default({}),                 // Node-specific configuration
  inputTemplate: jsonb('input_template').default({}),  // Input mapping template
  outputTemplate: jsonb('output_template').default({}), // Output mapping template
  promptOverride: text('prompt_override'),             // Custom prompt for LLM nodes
  promptVariables: jsonb('prompt_variables').default({}),

  // Connector (for integration nodes like DB, API, etc.)
  connectorId: uuid('connector_id').references(() => agentConnectors.id),

  // Execution settings
  timeoutMs: integer('timeout_ms').default(30000),
  retryCount: integer('retry_count').default(0),
  retryDelayMs: integer('retry_delay_ms').default(1000),

  // State
  isEnabled: boolean('is_enabled').default(true),

  // Timestamps
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  workflowIdIdx: index('idx_workflow_nodes_workflow_id').on(table.workflowId),
  nodeTypeIdx: index('idx_workflow_nodes_type').on(table.nodeType),
  uniqueNodeKey: uniqueIndex('unique_workflow_node_key').on(table.workflowId, table.nodeKey),
}));

// ============================================
// WORKFLOW EDGES
// ============================================

export const workflowEdges = pgTable('workflow_edges', {
  id: uuid('id').defaultRandom().primaryKey(),
  workflowId: uuid('workflow_id').notNull().references(() => agentWorkflows.id, { onDelete: 'cascade' }),

  // Connection
  sourceNodeId: uuid('source_node_id').notNull().references(() => workflowNodes.id, { onDelete: 'cascade' }),
  targetNodeId: uuid('target_node_id').notNull().references(() => workflowNodes.id, { onDelete: 'cascade' }),

  // Port specification
  sourcePort: varchar('source_port', { length: 100 }).default('default'),
  targetPort: varchar('target_port', { length: 100 }).default('default'),

  // Conditional logic
  edgeType: edgeTypeEnum('edge_type').default('default'),
  condition: jsonb('condition'), // {field, operator, value} or complex expression

  // Priority for multiple edges from same source
  priority: integer('priority').default(0),

  // Display
  label: varchar('label', { length: 100 }),

  // Timestamps
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  workflowIdIdx: index('idx_workflow_edges_workflow_id').on(table.workflowId),
  sourceNodeIdx: index('idx_workflow_edges_source').on(table.sourceNodeId),
  targetNodeIdx: index('idx_workflow_edges_target').on(table.targetNodeId),
}));

// ============================================
// AGENT CONNECTORS
// ============================================

export const agentConnectors = pgTable('agent_connectors', {
  id: uuid('id').defaultRandom().primaryKey(),
  agentId: uuid('agent_id').notNull().references(() => agents.id, { onDelete: 'cascade' }),

  // Identification
  name: varchar('name', { length: 255 }).notNull(),
  connectorType: connectorTypeEnum('connector_type').notNull(),

  // Configuration
  config: jsonb('config').notNull(),               // Connection details (non-sensitive)
  credentialsEncrypted: text('credentials_encrypted'), // Encrypted credentials

  // OAuth (for OAuth-based connectors)
  oauthTokensEncrypted: text('oauth_tokens_encrypted'),
  oauthExpiresAt: timestamp('oauth_expires_at', { withTimezone: true }),

  // Health
  lastHealthCheck: timestamp('last_health_check', { withTimezone: true }),
  isHealthy: boolean('is_healthy').default(true),
  healthMessage: text('health_message'),

  // State
  isActive: boolean('is_active').default(true),

  // Timestamps
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  agentIdIdx: index('idx_agent_connectors_agent_id').on(table.agentId),
  connectorTypeIdx: index('idx_agent_connectors_type').on(table.connectorType),
  uniqueName: uniqueIndex('unique_connector_agent_name').on(table.agentId, table.name),
}));

// ============================================
// WORKFLOW EXECUTIONS
// ============================================

export const workflowExecutions = pgTable('workflow_executions', {
  id: uuid('id').defaultRandom().primaryKey(),
  workflowId: uuid('workflow_id').notNull().references(() => agentWorkflows.id),
  agentId: uuid('agent_id').notNull().references(() => agents.id),

  // Session context
  sessionId: uuid('session_id'),
  threadId: varchar('thread_id', { length: 255 }),
  triggeredBy: varchar('triggered_by', { length: 100 }), // 'chat', 'webhook', 'schedule', 'test'

  // Status
  status: executionStatusEnum('status').default('pending'),

  // Timing
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  durationMs: integer('duration_ms'),

  // Input/Output
  inputData: jsonb('input_data'),
  outputData: jsonb('output_data'),
  finalResponse: text('final_response'),

  // Trace
  executionPath: jsonb('execution_path'), // Array of node_keys executed

  // Metrics
  totalTokens: integer('total_tokens').default(0),
  totalCost: real('total_cost').default(0),
  nodeCount: integer('node_count').default(0),

  // Error
  errorMessage: text('error_message'),
  errorNode: varchar('error_node', { length: 100 }),

  // State snapshot (for debugging/resume)
  finalState: jsonb('final_state'),

  // Timestamps
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  workflowIdIdx: index('idx_workflow_executions_workflow_id').on(table.workflowId),
  agentIdIdx: index('idx_workflow_executions_agent_id').on(table.agentId),
  sessionIdIdx: index('idx_workflow_executions_session_id').on(table.sessionId),
  statusIdx: index('idx_workflow_executions_status').on(table.status),
  startedAtIdx: index('idx_workflow_executions_started_at').on(table.startedAt),
}));

// ============================================
// WORKFLOW NODE EXECUTIONS
// ============================================

export const workflowNodeExecutions = pgTable('workflow_node_executions', {
  id: uuid('id').defaultRandom().primaryKey(),
  executionId: uuid('execution_id').notNull().references(() => workflowExecutions.id, { onDelete: 'cascade' }),

  // Node info
  nodeKey: varchar('node_key', { length: 100 }).notNull(),
  nodeType: varchar('node_type', { length: 100 }).notNull(),
  executionOrder: integer('execution_order').notNull(),

  // Timing
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  durationMs: integer('duration_ms'),

  // State
  inputState: jsonb('input_state'),   // State when node started
  outputState: jsonb('output_state'), // State updates from node

  // Status
  status: varchar('status', { length: 50 }), // 'success', 'failed', 'skipped'
  errorMessage: text('error_message'),

  // LLM usage (if applicable)
  tokensInput: integer('tokens_input'),
  tokensOutput: integer('tokens_output'),
  llmModel: varchar('llm_model', { length: 100 }),

  // Routing decision (if applicable)
  routingDecision: varchar('routing_decision', { length: 100 }),
}, (table) => ({
  executionIdIdx: index('idx_workflow_node_executions_execution_id').on(table.executionId),
  nodeKeyIdx: index('idx_workflow_node_executions_node_key').on(table.nodeKey),
}));

// ============================================
// RELATIONS
// ============================================

export const systemNodeTypesRelations = relations(systemNodeTypes, ({}) => ({}));

export const agentWorkflowsRelations = relations(agentWorkflows, ({ one, many }) => ({
  agent: one(agents, {
    fields: [agentWorkflows.agentId],
    references: [agents.id],
  }),
  createdByUser: one(adminUsers, {
    fields: [agentWorkflows.createdBy],
    references: [adminUsers.id],
  }),
  parentVersion: one(agentWorkflows, {
    fields: [agentWorkflows.parentVersionId],
    references: [agentWorkflows.id],
  }),
  nodes: many(workflowNodes),
  edges: many(workflowEdges),
  executions: many(workflowExecutions),
}));

export const workflowNodesRelations = relations(workflowNodes, ({ one, many }) => ({
  workflow: one(agentWorkflows, {
    fields: [workflowNodes.workflowId],
    references: [agentWorkflows.id],
  }),
  connector: one(agentConnectors, {
    fields: [workflowNodes.connectorId],
    references: [agentConnectors.id],
  }),
  outgoingEdges: many(workflowEdges, { relationName: 'sourceNode' }),
  incomingEdges: many(workflowEdges, { relationName: 'targetNode' }),
}));

export const workflowEdgesRelations = relations(workflowEdges, ({ one }) => ({
  workflow: one(agentWorkflows, {
    fields: [workflowEdges.workflowId],
    references: [agentWorkflows.id],
  }),
  sourceNode: one(workflowNodes, {
    fields: [workflowEdges.sourceNodeId],
    references: [workflowNodes.id],
    relationName: 'sourceNode',
  }),
  targetNode: one(workflowNodes, {
    fields: [workflowEdges.targetNodeId],
    references: [workflowNodes.id],
    relationName: 'targetNode',
  }),
}));

export const agentConnectorsRelations = relations(agentConnectors, ({ one, many }) => ({
  agent: one(agents, {
    fields: [agentConnectors.agentId],
    references: [agents.id],
  }),
  nodes: many(workflowNodes),
}));

export const workflowExecutionsRelations = relations(workflowExecutions, ({ one, many }) => ({
  workflow: one(agentWorkflows, {
    fields: [workflowExecutions.workflowId],
    references: [agentWorkflows.id],
  }),
  agent: one(agents, {
    fields: [workflowExecutions.agentId],
    references: [agents.id],
  }),
  nodeExecutions: many(workflowNodeExecutions),
}));

export const workflowNodeExecutionsRelations = relations(workflowNodeExecutions, ({ one }) => ({
  execution: one(workflowExecutions, {
    fields: [workflowNodeExecutions.executionId],
    references: [workflowExecutions.id],
  }),
}));

// ============================================
// AGENT EXPORT JOBS
// ============================================

export const exportJobStatusEnum = pgEnum('export_job_status', [
  'pending',
  'processing',
  'completed',
  'failed',
  'expired',
]);

export const agentExportJobs = pgTable('agent_export_jobs', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Agent and workflow being exported
  agentId: uuid('agent_id').notNull().references(() => agents.id, { onDelete: 'cascade' }),
  workflowId: uuid('workflow_id').notNull().references(() => agentWorkflows.id, { onDelete: 'cascade' }),

  // Job status
  status: exportJobStatusEnum('status').default('pending').notNull(),

  // Export configuration
  exportOptions: jsonb('export_options').default({}), // { includeTests, validateStrict, etc }

  // Generated agent metadata
  agentName: varchar('agent_name', { length: 255 }).notNull(),
  agentSlug: varchar('agent_slug', { length: 255 }).notNull(), // URL-safe version
  exportVersion: varchar('export_version', { length: 50 }).default('1.0.0'),

  // Export results
  filePath: varchar('file_path', { length: 1024 }), // Path to generated zip file
  fileSize: integer('file_size'), // Size in bytes
  downloadCount: integer('download_count').default(0),

  // Validation results
  validationResult: jsonb('validation_result'), // { isValid, errors, warnings }

  // Progress tracking
  progress: integer('progress').default(0), // 0-100
  currentStep: varchar('current_step', { length: 255 }), // Current processing step

  // Metadata about exported content
  exportedNodes: integer('exported_nodes').default(0),
  exportedPrompts: integer('exported_prompts').default(0),
  unsupportedNodes: jsonb('unsupported_nodes').default([]), // [{ nodeKey, nodeType, reason }]
  warnings: jsonb('warnings').default([]), // [{ code, message }]

  // Error handling
  errorMessage: text('error_message'),
  errorStack: text('error_stack'),

  // Timing
  startedAt: timestamp('started_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  expiresAt: timestamp('expires_at', { withTimezone: true }), // When the download link expires

  // Audit
  createdBy: uuid('created_by').references(() => adminUsers.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  agentIdIdx: index('idx_export_jobs_agent_id').on(table.agentId),
  workflowIdIdx: index('idx_export_jobs_workflow_id').on(table.workflowId),
  statusIdx: index('idx_export_jobs_status').on(table.status),
  createdAtIdx: index('idx_export_jobs_created_at').on(table.createdAt),
  expiresAtIdx: index('idx_export_jobs_expires_at').on(table.expiresAt),
}));

// Export job relations
export const agentExportJobsRelations = relations(agentExportJobs, ({ one }) => ({
  agent: one(agents, {
    fields: [agentExportJobs.agentId],
    references: [agents.id],
  }),
  workflow: one(agentWorkflows, {
    fields: [agentExportJobs.workflowId],
    references: [agentWorkflows.id],
  }),
  createdByUser: one(adminUsers, {
    fields: [agentExportJobs.createdBy],
    references: [adminUsers.id],
  }),
}));
