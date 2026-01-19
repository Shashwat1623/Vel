from typing import List, Optional, Dict, Any
from datetime import datetime
import uuid
import enum
from sqlalchemy import Column, String, Boolean, Integer, Text, ForeignKey, DateTime, JSON, ARRAY, Enum, BigInteger, Numeric, Float
from sqlalchemy.dialects.postgresql import UUID, JSONB, ARRAY as PG_ARRAY
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from pgvector.sqlalchemy import Vector


class Base(DeclarativeBase):
    pass


# ============================================
# WORKFLOW ENUMS
# ============================================

class AgentWorkflowType(str, enum.Enum):
    default = "default"
    custom = "custom"


class WorkflowStatus(str, enum.Enum):
    draft = "draft"
    testing = "testing"
    published = "published"
    archived = "archived"


class WorkflowType(str, enum.Enum):
    default = "default"
    custom = "custom"


class NodeCategory(str, enum.Enum):
    trigger = "trigger"
    input = "input"
    ai_llm = "ai_llm"
    logic = "logic"
    data = "data"
    integration = "integration"
    document = "document"
    communication = "communication"
    human_handoff = "human_handoff"
    training = "training"
    analytics = "analytics"
    security = "security"
    utility = "utility"


class NodeComplexity(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"


class EdgeType(str, enum.Enum):
    default = "default"
    conditional = "conditional"
    error = "error"


class ConnectorType(str, enum.Enum):
    database = "database"
    rest_api = "rest_api"
    graphql = "graphql"
    email = "email"
    slack = "slack"
    whatsapp = "whatsapp"
    sms = "sms"
    calendar = "calendar"
    storage = "storage"
    custom = "custom"


class ExecutionStatus(str, enum.Enum):
    pending = "pending"
    running = "running"
    paused = "paused"
    completed = "completed"
    failed = "failed"
    cancelled = "cancelled"

class Agent(Base):
    __tablename__ = "agents"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    organizationId: Mapped[Optional[uuid.UUID]] = mapped_column("organization_id", UUID(as_uuid=True))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    tags: Mapped[List[str]] = mapped_column(PG_ARRAY(Text), default=[])
    isActive: Mapped[bool] = mapped_column("is_active", Boolean, default=True)
    createdBy: Mapped[Optional[uuid.UUID]] = mapped_column("created_by", UUID(as_uuid=True))
    lastUsedAt: Mapped[Optional[datetime]] = mapped_column("last_used_at", DateTime(timezone=True))
    queryCount: Mapped[int] = mapped_column("query_count", BigInteger, default=0)
    customDictionary: Mapped[Dict[str, Any]] = mapped_column("custom_dictionary", JSONB, default={})
    maxResultsLimit: Mapped[int] = mapped_column("max_results_limit", Integer, default=1000)
    timeoutSeconds: Mapped[int] = mapped_column("timeout_seconds", Integer, default=30)
    llmProvider: Mapped[Optional[str]] = mapped_column("llm_provider", Enum('openai', 'anthropic', name='llm_provider', create_type=False), default="openai")
    llmModel: Mapped[Optional[str]] = mapped_column("llm_model", String(100), default="gpt-4-turbo-preview")
    llmTemperature: Mapped[Optional[float]] = mapped_column("llm_temperature", Numeric(3, 2), default=0.0)
    disabledSensitivityRules: Mapped[List[str]] = mapped_column("disabled_sensitivity_rules", PG_ARRAY(Text), default=[])
    isStatic: Mapped[bool] = mapped_column("is_static", Boolean, default=False)
    # Workflow fields
    workflowType: Mapped[Optional[AgentWorkflowType]] = mapped_column("workflow_type", Enum(AgentWorkflowType, name="agent_workflow_type", create_type=False), default=AgentWorkflowType.default)
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)

    # Relationships
    externalDb: Mapped[Optional["AgentExternalDbCredentials"]] = relationship("AgentExternalDbCredentials", uselist=False, back_populates="agent")
    tables: Mapped[List["AgentTable"]] = relationship("AgentTable", back_populates="agent")
    sensitivityRules: Mapped[List["SensitiveFieldRegistryAgent"]] = relationship("SensitiveFieldRegistryAgent", back_populates="agent")
    forbiddenFields: Mapped[List["ForbiddenField"]] = relationship("ForbiddenField", back_populates="agent")
    embeddings: Mapped[List["AgentSchemaEmbedding"]] = relationship("AgentSchemaEmbedding", back_populates="agent")
    columns: Mapped[List["AgentColumn"]] = relationship("AgentColumn", back_populates="agent")
    relationships: Mapped[List["AgentRelationship"]] = relationship("AgentRelationship", back_populates="agent")
    # Workflow relationships
    workflows: Mapped[List["AgentWorkflow"]] = relationship("AgentWorkflow", back_populates="agent")
    connectors: Mapped[List["AgentConnector"]] = relationship("AgentConnector", back_populates="agent")

class AgentExternalDbCredentials(Base):
    __tablename__ = "agent_external_db_credentials"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agentId: Mapped[uuid.UUID] = mapped_column("agent_id", ForeignKey("agents.id", ondelete="CASCADE"), unique=True)
    dbType: Mapped[str] = mapped_column("db_type", Enum('postgresql', 'mysql', name='db_type', create_type=False), nullable=False)
    host: Mapped[str] = mapped_column(String(255), nullable=False)
    port: Mapped[int] = mapped_column(Integer, nullable=False)
    databaseName: Mapped[str] = mapped_column("database_name", String(255), nullable=False)
    username: Mapped[str] = mapped_column(String(255), nullable=False)
    encryptedPassword: Mapped[str] = mapped_column("encrypted_password", Text, nullable=False)
    sslEnabled: Mapped[bool] = mapped_column("ssl_enabled", Boolean, default=False)
    sslCaCert: Mapped[Optional[str]] = mapped_column("ssl_ca_cert", Text)
    sslClientCert: Mapped[Optional[str]] = mapped_column("ssl_client_cert", Text)
    sslClientKey: Mapped[Optional[str]] = mapped_column("ssl_client_key", Text)
    connectionPoolSize: Mapped[int] = mapped_column("connection_pool_size", Integer, default=5)
    connectionTimeoutMs: Mapped[int] = mapped_column("connection_timeout_ms", Integer, default=5000)
    schemaFilterInclude: Mapped[List[str]] = mapped_column("schema_filter_include", PG_ARRAY(Text), default=[])
    schemaFilterExclude: Mapped[List[str]] = mapped_column("schema_filter_exclude", PG_ARRAY(Text), default=[])
    lastConnectionTestAt: Mapped[Optional[datetime]] = mapped_column("last_connection_test_at", DateTime(timezone=True))
    lastConnectionTestSuccess: Mapped[Optional[bool]] = mapped_column("last_connection_test_success", Boolean)
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)
    
    agent: Mapped["Agent"] = relationship("Agent", back_populates="externalDb")

class AgentTable(Base):
    __tablename__ = "agent_tables"
    
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agentId: Mapped[uuid.UUID] = mapped_column("agent_id", ForeignKey("agents.id", ondelete="CASCADE"))
    tableName: Mapped[str] = mapped_column("table_name", String(255), nullable=False)
    schemaName: Mapped[str] = mapped_column("schema_name", String(255), default='public')
    originalComment: Mapped[Optional[str]] = mapped_column("original_comment", Text)
    adminDescription: Mapped[Optional[str]] = mapped_column("admin_description", Text)
    semanticHints: Mapped[Optional[str]] = mapped_column("semantic_hints", Text)
    customPrompt: Mapped[Optional[str]] = mapped_column("custom_prompt", Text)
    isVisible: Mapped[bool] = mapped_column("is_visible", Boolean, default=True)
    isQueryable: Mapped[bool] = mapped_column("is_queryable", Boolean, default=True)
    rowCountEstimate: Mapped[Optional[int]] = mapped_column("row_count_estimate", BigInteger)
    lastAnalyzedAt: Mapped[Optional[datetime]] = mapped_column("last_analyzed_at", DateTime(timezone=True))
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)
    
    agent: Mapped["Agent"] = relationship("Agent", back_populates="tables")
    columns: Mapped[List["AgentColumn"]] = relationship("AgentColumn", back_populates="table")

class AgentColumn(Base):
    __tablename__ = "agent_columns"
    
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agentId: Mapped[uuid.UUID] = mapped_column("agent_id", ForeignKey("agents.id", ondelete="CASCADE"), nullable=False)
    tableId: Mapped[uuid.UUID] = mapped_column("table_id", ForeignKey("agent_tables.id", ondelete="CASCADE"), nullable=False)
    columnName: Mapped[str] = mapped_column("column_name", String(255), nullable=False)
    dataType: Mapped[str] = mapped_column("data_type", String(100), nullable=False)
    isNullable: Mapped[Optional[bool]] = mapped_column("is_nullable", Boolean, default=True)
    isPrimaryKey: Mapped[Optional[bool]] = mapped_column("is_primary_key", Boolean, default=False)
    isForeignKey: Mapped[Optional[bool]] = mapped_column("is_foreign_key", Boolean, default=False)
    isUnique: Mapped[Optional[bool]] = mapped_column("is_unique", Boolean, default=False)
    isIndexed: Mapped[Optional[bool]] = mapped_column("is_indexed", Boolean, default=False)
    defaultValue: Mapped[Optional[str]] = mapped_column("default_value", Text)
    originalComment: Mapped[Optional[str]] = mapped_column("original_comment", Text)
    adminDescription: Mapped[Optional[str]] = mapped_column("admin_description", Text)
    semanticHints: Mapped[Optional[str]] = mapped_column("semantic_hints", Text)
    customPrompt: Mapped[Optional[str]] = mapped_column("custom_prompt", Text)
    sampleValues: Mapped[Optional[List[str]]] = mapped_column("sample_values", PG_ARRAY(Text))
    valueDistribution: Mapped[Optional[Any]] = mapped_column("value_distribution", JSONB)
    isVisible: Mapped[Optional[bool]] = mapped_column("is_visible", Boolean, default=True)
    isQueryable: Mapped[Optional[bool]] = mapped_column("is_queryable", Boolean, default=True)
    isSensitive: Mapped[Optional[bool]] = mapped_column("is_sensitive", Boolean, default=False)
    sensitivityOverride: Mapped[Optional[str]] = mapped_column("sensitivity_override", Enum('low', 'medium', 'high', 'critical', name='sensitivity_level'), nullable=True)
    maskingStrategyOverride: Mapped[Optional[str]] = mapped_column("masking_strategy_override", Enum('full', 'partial', 'hash', 'redact', 'tokenize', name='masking_strategy'), nullable=True)
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)
    
    table: Mapped["AgentTable"] = relationship("AgentTable", back_populates="columns")
    agent: Mapped["Agent"] = relationship("Agent", back_populates="columns")

class AgentRelationship(Base):
    __tablename__ = "agent_relationships"
    
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agentId: Mapped[uuid.UUID] = mapped_column("agent_id", ForeignKey("agents.id", ondelete="CASCADE"), nullable=False)
    sourceTableId: Mapped[uuid.UUID] = mapped_column("source_table_id", ForeignKey("agent_tables.id", ondelete="CASCADE"), nullable=False)
    sourceColumnId: Mapped[uuid.UUID] = mapped_column("source_column_id", ForeignKey("agent_columns.id", ondelete="CASCADE"), nullable=False)
    targetTableId: Mapped[uuid.UUID] = mapped_column("target_table_id", ForeignKey("agent_tables.id", ondelete="CASCADE"), nullable=False)
    targetColumnId: Mapped[uuid.UUID] = mapped_column("target_column_id", ForeignKey("agent_columns.id", ondelete="CASCADE"), nullable=False)
    relationshipType: Mapped[Optional[str]] = mapped_column("relationship_type", String(50), default='foreign_key')
    isInferred: Mapped[Optional[bool]] = mapped_column("is_inferred", Boolean, default=False)
    confidenceScore: Mapped[Optional[float]] = mapped_column("confidence_score", Numeric(3, 2))
    originalConstraintName: Mapped[Optional[str]] = mapped_column("original_constraint_name", String(255))
    adminDescription: Mapped[Optional[str]] = mapped_column("admin_description", Text)
    isActive: Mapped[Optional[bool]] = mapped_column("is_active", Boolean, default=True)
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)

    agent: Mapped["Agent"] = relationship("Agent", back_populates="relationships")

class AgentSchemaEmbedding(Base):
    __tablename__ = "agent_schema_embeddings"
    
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agentId: Mapped[uuid.UUID] = mapped_column("agent_id", ForeignKey("agents.id", ondelete="CASCADE"), nullable=False)
    targetType: Mapped[str] = mapped_column("target_type", String(50), nullable=False) # 'table', 'column'
    targetId: Mapped[uuid.UUID] = mapped_column("target_id", UUID(as_uuid=True), nullable=False)
    embeddingText: Mapped[str] = mapped_column("embedding_text", Text, nullable=False)
    embeddingVector: Mapped[Any] = mapped_column("embedding_vector", Vector(1536))
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)
    
    agent: Mapped["Agent"] = relationship("Agent", back_populates="embeddings")

class SensitiveFieldRegistryGlobal(Base):
    __tablename__ = "sensitive_field_registry_global"
    
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patternType: Mapped[str] = mapped_column("pattern_type", String(50), nullable=False)
    patternValue: Mapped[str] = mapped_column("pattern_value", Text, nullable=False)
    patternRegex: Mapped[Optional[str]] = mapped_column("pattern_regex", Text)
    sensitivityLevel: Mapped[str] = mapped_column("sensitivity_level", Enum('low', 'medium', 'high', 'critical', name='sensitivity_level', create_type=False), default='high')
    maskingStrategy: Mapped[str] = mapped_column("masking_strategy", Enum('full', 'partial', 'hash', 'redact', 'tokenize', name='masking_strategy', create_type=False), default='full')
    description: Mapped[Optional[str]] = mapped_column(Text)
    isActive: Mapped[bool] = mapped_column("is_active", Boolean, default=True)
    createdBy: Mapped[Optional[uuid.UUID]] = mapped_column("created_by", UUID(as_uuid=True))
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)

class SensitiveFieldRegistryAgent(Base):
    __tablename__ = "sensitive_field_registry_agent"
    
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agentId: Mapped[uuid.UUID] = mapped_column("agent_id", ForeignKey("agents.id", ondelete="CASCADE"), nullable=False)
    # The actual DB has pattern_type, pattern_value etc, not 'pattern'.
    # Syncing model to match DB schema from migration 0000_calm_puppet_master.sql
    columnId: Mapped[Optional[uuid.UUID]] = mapped_column("column_id", UUID(as_uuid=True))
    patternType: Mapped[Optional[str]] = mapped_column("pattern_type", String(50))
    patternValue: Mapped[Optional[str]] = mapped_column("pattern_value", Text)
    patternRegex: Mapped[Optional[str]] = mapped_column("pattern_regex", Text)
    
    sensitivityLevel: Mapped[str] = mapped_column("sensitivity_level", Enum('low', 'medium', 'high', 'critical', name='sensitivity_level'), default='high')
    maskingStrategy: Mapped[str] = mapped_column("masking_strategy", Enum('full', 'partial', 'hash', 'redact', 'tokenize', name='masking_strategy'), default='full')
    description: Mapped[Optional[str]] = mapped_column(Text)
    isActive: Mapped[bool] = mapped_column("is_active", Boolean, default=True)
    createdBy: Mapped[Optional[uuid.UUID]] = mapped_column("created_by", UUID(as_uuid=True))
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)
    
    agent: Mapped["Agent"] = relationship("Agent", back_populates="sensitivityRules")

class ForbiddenField(Base):
    __tablename__ = "forbidden_fields"
    
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agentId: Mapped[Optional[uuid.UUID]] = mapped_column("agent_id", ForeignKey("agents.id", ondelete="CASCADE"))
    scope: Mapped[str] = mapped_column(String(20), default='agent')
    tablePattern: Mapped[Optional[str]] = mapped_column("table_pattern", Text)
    columnPattern: Mapped[Optional[str]] = mapped_column("column_pattern", Text)
    reason: Mapped[Optional[str]] = mapped_column(Text)
    isActive: Mapped[bool] = mapped_column("is_active", Boolean, default=True)
    createdBy: Mapped[Optional[uuid.UUID]] = mapped_column("created_by", UUID(as_uuid=True))
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)
    
    agent: Mapped["Agent"] = relationship("Agent", back_populates="forbiddenFields")

class Conversation(Base):
    __tablename__ = "conversations"
    
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agentId: Mapped[uuid.UUID] = mapped_column("agent_id", ForeignKey("agents.id", ondelete="CASCADE"), nullable=False)
    userId: Mapped[Optional[uuid.UUID]] = mapped_column("user_id", UUID(as_uuid=True))
    apiKeyId: Mapped[Optional[uuid.UUID]] = mapped_column("api_key_id", UUID(as_uuid=True))
    title: Mapped[Optional[str]] = mapped_column(String(255))
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)


class ConversationRole(str, enum.Enum):
    user = "user"
    assistant = "assistant"
    system = "system"

class Message(Base):
    __tablename__ = "messages"
    
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    conversationId: Mapped[uuid.UUID] = mapped_column("conversation_id", ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False)
    role: Mapped[ConversationRole] = mapped_column(Enum(ConversationRole, name="conversation_role", create_type=False), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    metadata_: Mapped[Optional[Dict[str, Any]]] = mapped_column("metadata", JSONB, default={})
    threadId: Mapped[Optional[str]] = mapped_column("thread_id", String(255))  # NEW
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)

class QueryThread(Base):
    """Track query refinement sessions within conversations"""
    __tablename__ = "query_threads"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    conversationId: Mapped[uuid.UUID] = mapped_column("conversation_id", ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False)
    threadId: Mapped[str] = mapped_column("thread_id", String(255), nullable=False, unique=True)
    initialQuery: Mapped[str] = mapped_column("initial_query", Text, nullable=False)
    currentSql: Mapped[Optional[str]] = mapped_column("current_sql", Text)
    metadata_: Mapped[Dict[str, Any]] = mapped_column("metadata", JSONB, default={})
    iterationCount: Mapped[int] = mapped_column("iteration_count", Integer, default=1)
    status: Mapped[str] = mapped_column(String(50), default="active")  # active, completed
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)

class QueryHistory(Base):
    """Audit log for all query requests and responses"""
    __tablename__ = "query_history"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agentId: Mapped[uuid.UUID] = mapped_column("agent_id", ForeignKey("agents.id", ondelete="CASCADE"), nullable=False)
    organizationId: Mapped[Optional[uuid.UUID]] = mapped_column("organization_id", UUID(as_uuid=True))
    sessionId: Mapped[Optional[str]] = mapped_column("session_id", String(255))
    userMessage: Mapped[str] = mapped_column("user_message", Text, nullable=False)
    canonicalQuery: Mapped[Optional[Dict[str, Any]]] = mapped_column("canonical_query", JSONB)
    generatedSql: Mapped[Optional[str]] = mapped_column("generated_sql", Text)
    sqlDialect: Mapped[Optional[str]] = mapped_column("sql_dialect", Enum('postgresql', 'mysql', name='db_type', create_type=False))
    executionTimeMs: Mapped[Optional[int]] = mapped_column("execution_time_ms", Integer)
    rowCount: Mapped[Optional[int]] = mapped_column("row_count", Integer)
    isSuccess: Mapped[bool] = mapped_column("is_success", Boolean, default=True)
    errorMessage: Mapped[Optional[str]] = mapped_column("error_message", Text)
    validationErrors: Mapped[Optional[Dict[str, Any]]] = mapped_column("validation_errors", JSONB)
    sanitizationApplied: Mapped[Optional[Dict[str, Any]]] = mapped_column("sanitization_applied", JSONB)
    threadId: Mapped[Optional[str]] = mapped_column("thread_id", String(255))
    isRefinement: Mapped[bool] = mapped_column("is_refinement", Boolean, default=False)
    iterationCount: Mapped[int] = mapped_column("iteration_count", Integer, default=1)
    apiKeyId: Mapped[Optional[uuid.UUID]] = mapped_column("api_key_id", UUID(as_uuid=True))
    apiKeyName: Mapped[Optional[str]] = mapped_column("api_key_name", String(255))
    userId: Mapped[Optional[uuid.UUID]] = mapped_column("user_id", UUID(as_uuid=True))
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)

    # Relationships
    agent: Mapped["Agent"] = relationship("Agent")
    pipelineExecutions: Mapped[List["QueryPipelineExecution"]] = relationship("QueryPipelineExecution", back_populates="queryHistory", cascade="all, delete-orphan")
    llmCalls: Mapped[List["QueryLlmCall"]] = relationship("QueryLlmCall", back_populates="queryHistory", cascade="all, delete-orphan")

class QueryPipelineExecution(Base):
    """Track execution flow through pipeline nodes"""
    __tablename__ = "query_pipeline_execution"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    queryHistoryId: Mapped[uuid.UUID] = mapped_column("query_history_id", ForeignKey("query_history.id", ondelete="CASCADE"), nullable=False)
    nodeName: Mapped[str] = mapped_column("node_name", String(100), nullable=False)
    executionOrder: Mapped[int] = mapped_column("execution_order", Integer, nullable=False)
    startedAt: Mapped[datetime] = mapped_column("started_at", DateTime(timezone=True), nullable=False)
    completedAt: Mapped[Optional[datetime]] = mapped_column("completed_at", DateTime(timezone=True))
    durationMs: Mapped[Optional[int]] = mapped_column("duration_ms", Integer)
    nodeState: Mapped[Optional[Dict[str, Any]]] = mapped_column("node_state", JSONB)
    error: Mapped[Optional[str]] = mapped_column(Text)
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)

    # Relationships
    queryHistory: Mapped["QueryHistory"] = relationship("QueryHistory", back_populates="pipelineExecutions")

class QueryLlmCall(Base):
    """Track all LLM API calls with complete configuration (sanitized)"""
    __tablename__ = "query_llm_calls"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    queryHistoryId: Mapped[uuid.UUID] = mapped_column("query_history_id", ForeignKey("query_history.id", ondelete="CASCADE"), nullable=False)
    nodeName: Mapped[str] = mapped_column("node_name", String(100), nullable=False)
    llmProvider: Mapped[str] = mapped_column("llm_provider", Enum('openai', 'anthropic', name='llm_provider', create_type=False), nullable=False)
    llmModel: Mapped[str] = mapped_column("llm_model", String(100), nullable=False)
    systemPrompt: Mapped[Optional[str]] = mapped_column("system_prompt", Text)
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    response: Mapped[Optional[str]] = mapped_column(Text)
    llmConfig: Mapped[Optional[Dict[str, Any]]] = mapped_column("llm_config", JSONB)
    tokenUsage: Mapped[Optional[Dict[str, Any]]] = mapped_column("token_usage", JSONB)
    durationMs: Mapped[Optional[int]] = mapped_column("duration_ms", Integer)
    error: Mapped[Optional[str]] = mapped_column(Text)
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)

    # Relationships
    queryHistory: Mapped["QueryHistory"] = relationship("QueryHistory", back_populates="llmCalls")


# ============================================
# WORKFLOW MODELS
# ============================================

class SystemNodeType(Base):
    """Registry of available node types for workflows"""
    __tablename__ = "system_node_types"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    # Identification
    nodeType: Mapped[str] = mapped_column("node_type", String(100), nullable=False, unique=True)
    displayName: Mapped[str] = mapped_column("display_name", String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    category: Mapped[NodeCategory] = mapped_column(Enum(NodeCategory, name="node_category", create_type=False), nullable=False)
    complexity: Mapped[Optional[NodeComplexity]] = mapped_column(Enum(NodeComplexity, name="node_complexity", create_type=False), default=NodeComplexity.medium)
    # UI
    icon: Mapped[Optional[str]] = mapped_column(String(50), default='default')
    color: Mapped[Optional[str]] = mapped_column(String(20), default='#6366f1')
    # Schema
    configSchema: Mapped[Optional[Dict[str, Any]]] = mapped_column("config_schema", JSONB)
    inputSchema: Mapped[Optional[Dict[str, Any]]] = mapped_column("input_schema", JSONB)
    outputSchema: Mapped[Optional[Dict[str, Any]]] = mapped_column("output_schema", JSONB)
    inputPorts: Mapped[List[Dict[str, Any]]] = mapped_column("input_ports", JSONB, default=[])
    outputPorts: Mapped[List[Dict[str, Any]]] = mapped_column("output_ports", JSONB, default=[])
    # State requirements
    requiredStateFields: Mapped[List[str]] = mapped_column("required_state_fields", JSONB, default=[])
    outputStateFields: Mapped[List[str]] = mapped_column("output_state_fields", JSONB, default=[])
    # Routing
    supportsConditionalRouting: Mapped[bool] = mapped_column("supports_conditional_routing", Boolean, default=False)
    routingOutputs: Mapped[List[str]] = mapped_column("routing_outputs", JSONB, default=[])
    # Constraints
    isEntryPoint: Mapped[bool] = mapped_column("is_entry_point", Boolean, default=False)
    isTerminal: Mapped[bool] = mapped_column("is_terminal", Boolean, default=False)
    maxInstances: Mapped[Optional[int]] = mapped_column("max_instances", Integer)
    requiresConnector: Mapped[Optional[ConnectorType]] = mapped_column("requires_connector", Enum(ConnectorType, name="connector_type", create_type=False))
    # Execution
    supportsStreaming: Mapped[bool] = mapped_column("supports_streaming", Boolean, default=False)
    defaultTimeoutMs: Mapped[int] = mapped_column("default_timeout_ms", Integer, default=30000)
    # System flags
    isSystem: Mapped[bool] = mapped_column("is_system", Boolean, default=True)
    isActive: Mapped[bool] = mapped_column("is_active", Boolean, default=True)
    isMvp: Mapped[bool] = mapped_column("is_mvp", Boolean, default=False)
    # Timestamps
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)


class AgentConnector(Base):
    """External connectors for agent integrations"""
    __tablename__ = "agent_connectors"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agentId: Mapped[uuid.UUID] = mapped_column("agent_id", ForeignKey("agents.id", ondelete="CASCADE"), nullable=False)
    # Identification
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    connectorType: Mapped[ConnectorType] = mapped_column("connector_type", Enum(ConnectorType, name="connector_type", create_type=False), nullable=False)
    # Configuration
    config: Mapped[Dict[str, Any]] = mapped_column(JSONB, nullable=False)
    credentialsEncrypted: Mapped[Optional[str]] = mapped_column("credentials_encrypted", Text)
    # OAuth
    oauthTokensEncrypted: Mapped[Optional[str]] = mapped_column("oauth_tokens_encrypted", Text)
    oauthExpiresAt: Mapped[Optional[datetime]] = mapped_column("oauth_expires_at", DateTime(timezone=True))
    # Health
    lastHealthCheck: Mapped[Optional[datetime]] = mapped_column("last_health_check", DateTime(timezone=True))
    isHealthy: Mapped[bool] = mapped_column("is_healthy", Boolean, default=True)
    healthMessage: Mapped[Optional[str]] = mapped_column("health_message", Text)
    # State
    isActive: Mapped[bool] = mapped_column("is_active", Boolean, default=True)
    # Timestamps
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)

    # Relationships
    agent: Mapped["Agent"] = relationship("Agent", back_populates="connectors")
    nodes: Mapped[List["WorkflowNode"]] = relationship("WorkflowNode", back_populates="connector")


class AgentWorkflow(Base):
    """Workflow definitions for agents"""
    __tablename__ = "agent_workflows"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agentId: Mapped[uuid.UUID] = mapped_column("agent_id", ForeignKey("agents.id", ondelete="CASCADE"), nullable=False)
    # Identification
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    # Workflow type
    workflowType: Mapped[Optional[WorkflowType]] = mapped_column("workflow_type", Enum(WorkflowType, name="workflow_type", create_type=False), default=WorkflowType.custom)
    # Versioning
    version: Mapped[int] = mapped_column(Integer, default=1)
    parentVersionId: Mapped[Optional[uuid.UUID]] = mapped_column("parent_version_id", UUID(as_uuid=True))
    # Lifecycle
    status: Mapped[Optional[WorkflowStatus]] = mapped_column(Enum(WorkflowStatus, name="workflow_status", create_type=False), default=WorkflowStatus.draft)
    isLatest: Mapped[bool] = mapped_column("is_latest", Boolean, default=False)
    # Graph structure
    entryNodeId: Mapped[Optional[uuid.UUID]] = mapped_column("entry_node_id", UUID(as_uuid=True))
    graphSnapshot: Mapped[Optional[Dict[str, Any]]] = mapped_column("graph_snapshot", JSONB)
    # Settings
    settings: Mapped[Dict[str, Any]] = mapped_column(JSONB, default={})
    # Timestamps
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)
    publishedAt: Mapped[Optional[datetime]] = mapped_column("published_at", DateTime(timezone=True))
    createdBy: Mapped[Optional[uuid.UUID]] = mapped_column("created_by", UUID(as_uuid=True))

    # Relationships
    agent: Mapped["Agent"] = relationship("Agent", back_populates="workflows")
    nodes: Mapped[List["WorkflowNode"]] = relationship("WorkflowNode", back_populates="workflow", cascade="all, delete-orphan")
    edges: Mapped[List["WorkflowEdge"]] = relationship("WorkflowEdge", back_populates="workflow", cascade="all, delete-orphan")
    executions: Mapped[List["WorkflowExecution"]] = relationship("WorkflowExecution", back_populates="workflow")


class WorkflowNode(Base):
    """Nodes within a workflow graph"""
    __tablename__ = "workflow_nodes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workflowId: Mapped[uuid.UUID] = mapped_column("workflow_id", ForeignKey("agent_workflows.id", ondelete="CASCADE"), nullable=False)
    # Identification
    nodeKey: Mapped[str] = mapped_column("node_key", String(100), nullable=False)
    nodeType: Mapped[str] = mapped_column("node_type", String(100), nullable=False)
    # Display
    displayName: Mapped[Optional[str]] = mapped_column("display_name", String(255))
    description: Mapped[Optional[str]] = mapped_column(Text)
    positionX: Mapped[float] = mapped_column("position_x", Float, default=0)
    positionY: Mapped[float] = mapped_column("position_y", Float, default=0)
    # Configuration
    config: Mapped[Dict[str, Any]] = mapped_column(JSONB, default={})
    inputTemplate: Mapped[Dict[str, Any]] = mapped_column("input_template", JSONB, default={})
    outputTemplate: Mapped[Dict[str, Any]] = mapped_column("output_template", JSONB, default={})
    promptOverride: Mapped[Optional[str]] = mapped_column("prompt_override", Text)
    promptVariables: Mapped[Dict[str, Any]] = mapped_column("prompt_variables", JSONB, default={})
    # Connector
    connectorId: Mapped[Optional[uuid.UUID]] = mapped_column("connector_id", ForeignKey("agent_connectors.id"))
    # Execution settings
    timeoutMs: Mapped[int] = mapped_column("timeout_ms", Integer, default=30000)
    retryCount: Mapped[int] = mapped_column("retry_count", Integer, default=0)
    retryDelayMs: Mapped[int] = mapped_column("retry_delay_ms", Integer, default=1000)
    # State
    isEnabled: Mapped[bool] = mapped_column("is_enabled", Boolean, default=True)
    # Timestamps
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)
    updatedAt: Mapped[datetime] = mapped_column("updated_at", DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)

    # Relationships
    workflow: Mapped["AgentWorkflow"] = relationship("AgentWorkflow", back_populates="nodes")
    connector: Mapped[Optional["AgentConnector"]] = relationship("AgentConnector", back_populates="nodes")
    outgoingEdges: Mapped[List["WorkflowEdge"]] = relationship("WorkflowEdge", foreign_keys="[WorkflowEdge.sourceNodeId]", back_populates="sourceNode")
    incomingEdges: Mapped[List["WorkflowEdge"]] = relationship("WorkflowEdge", foreign_keys="[WorkflowEdge.targetNodeId]", back_populates="targetNode")


class WorkflowEdge(Base):
    """Edges connecting nodes in a workflow"""
    __tablename__ = "workflow_edges"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workflowId: Mapped[uuid.UUID] = mapped_column("workflow_id", ForeignKey("agent_workflows.id", ondelete="CASCADE"), nullable=False)
    # Connection
    sourceNodeId: Mapped[uuid.UUID] = mapped_column("source_node_id", ForeignKey("workflow_nodes.id", ondelete="CASCADE"), nullable=False)
    targetNodeId: Mapped[uuid.UUID] = mapped_column("target_node_id", ForeignKey("workflow_nodes.id", ondelete="CASCADE"), nullable=False)
    # Port specification
    sourcePort: Mapped[str] = mapped_column("source_port", String(100), default='default')
    targetPort: Mapped[str] = mapped_column("target_port", String(100), default='default')
    # Conditional logic
    edgeType: Mapped[Optional[EdgeType]] = mapped_column("edge_type", Enum(EdgeType, name="edge_type", create_type=False), default=EdgeType.default)
    condition: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSONB)
    # Priority
    priority: Mapped[int] = mapped_column(Integer, default=0)
    # Display
    label: Mapped[Optional[str]] = mapped_column(String(100))
    # Timestamps
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)

    # Relationships
    workflow: Mapped["AgentWorkflow"] = relationship("AgentWorkflow", back_populates="edges")
    sourceNode: Mapped["WorkflowNode"] = relationship("WorkflowNode", foreign_keys=[sourceNodeId], back_populates="outgoingEdges")
    targetNode: Mapped["WorkflowNode"] = relationship("WorkflowNode", foreign_keys=[targetNodeId], back_populates="incomingEdges")


class WorkflowExecution(Base):
    """Execution records for workflow runs"""
    __tablename__ = "workflow_executions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workflowId: Mapped[uuid.UUID] = mapped_column("workflow_id", ForeignKey("agent_workflows.id"), nullable=False)
    agentId: Mapped[uuid.UUID] = mapped_column("agent_id", ForeignKey("agents.id"), nullable=False)
    # Session context
    sessionId: Mapped[Optional[uuid.UUID]] = mapped_column("session_id", UUID(as_uuid=True))
    threadId: Mapped[Optional[str]] = mapped_column("thread_id", String(255))
    triggeredBy: Mapped[Optional[str]] = mapped_column("triggered_by", String(100))
    # Status
    status: Mapped[Optional[ExecutionStatus]] = mapped_column(Enum(ExecutionStatus, name="execution_status", create_type=False), default=ExecutionStatus.pending)
    # Timing
    startedAt: Mapped[datetime] = mapped_column("started_at", DateTime(timezone=True), default=datetime.now)
    completedAt: Mapped[Optional[datetime]] = mapped_column("completed_at", DateTime(timezone=True))
    durationMs: Mapped[Optional[int]] = mapped_column("duration_ms", Integer)
    # Input/Output
    inputData: Mapped[Optional[Dict[str, Any]]] = mapped_column("input_data", JSONB)
    outputData: Mapped[Optional[Dict[str, Any]]] = mapped_column("output_data", JSONB)
    finalResponse: Mapped[Optional[str]] = mapped_column("final_response", Text)
    # Trace
    executionPath: Mapped[Optional[List[str]]] = mapped_column("execution_path", JSONB)
    # Metrics
    totalTokens: Mapped[int] = mapped_column("total_tokens", Integer, default=0)
    totalCost: Mapped[float] = mapped_column("total_cost", Float, default=0)
    nodeCount: Mapped[int] = mapped_column("node_count", Integer, default=0)
    # Error
    errorMessage: Mapped[Optional[str]] = mapped_column("error_message", Text)
    errorNode: Mapped[Optional[str]] = mapped_column("error_node", String(100))
    # State snapshot
    finalState: Mapped[Optional[Dict[str, Any]]] = mapped_column("final_state", JSONB)
    # Timestamps
    createdAt: Mapped[datetime] = mapped_column("created_at", DateTime(timezone=True), default=datetime.now)

    # Relationships
    workflow: Mapped["AgentWorkflow"] = relationship("AgentWorkflow", back_populates="executions")
    nodeExecutions: Mapped[List["WorkflowNodeExecution"]] = relationship("WorkflowNodeExecution", back_populates="execution", cascade="all, delete-orphan")


class WorkflowNodeExecution(Base):
    """Execution records for individual node runs within a workflow execution"""
    __tablename__ = "workflow_node_executions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    executionId: Mapped[uuid.UUID] = mapped_column("execution_id", ForeignKey("workflow_executions.id", ondelete="CASCADE"), nullable=False)
    # Node info
    nodeKey: Mapped[str] = mapped_column("node_key", String(100), nullable=False)
    nodeType: Mapped[str] = mapped_column("node_type", String(100), nullable=False)
    executionOrder: Mapped[int] = mapped_column("execution_order", Integer, nullable=False)
    # Timing
    startedAt: Mapped[datetime] = mapped_column("started_at", DateTime(timezone=True), default=datetime.now)
    completedAt: Mapped[Optional[datetime]] = mapped_column("completed_at", DateTime(timezone=True))
    durationMs: Mapped[Optional[int]] = mapped_column("duration_ms", Integer)
    # State
    inputState: Mapped[Optional[Dict[str, Any]]] = mapped_column("input_state", JSONB)
    outputState: Mapped[Optional[Dict[str, Any]]] = mapped_column("output_state", JSONB)
    # Status
    status: Mapped[Optional[str]] = mapped_column(String(50))
    errorMessage: Mapped[Optional[str]] = mapped_column("error_message", Text)
    # LLM usage
    tokensInput: Mapped[Optional[int]] = mapped_column("tokens_input", Integer)
    tokensOutput: Mapped[Optional[int]] = mapped_column("tokens_output", Integer)
    llmModel: Mapped[Optional[str]] = mapped_column("llm_model", String(100))
    # Routing
    routingDecision: Mapped[Optional[str]] = mapped_column("routing_decision", String(100))

    # Relationships
    execution: Mapped["WorkflowExecution"] = relationship("WorkflowExecution", back_populates="nodeExecutions")
