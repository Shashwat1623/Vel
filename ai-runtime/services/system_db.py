from typing import Dict, Any, List, Optional
import uuid
import json
import structlog
from datetime import datetime
from sqlalchemy import select, update, text, Integer
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import selectinload

from db.session import get_db
from db.models import (
    Agent, AgentExternalDbCredentials, AgentTable, AgentColumn,
    SensitiveFieldRegistryAgent, SensitiveFieldRegistryGlobal, ForbiddenField, AgentSchemaEmbedding,
    AgentRelationship
)
from services.encryption import encryption_service
from services.cache_service import cache_service

logger = structlog.get_logger()

class SystemDBService:
    async def get_agent_config(self, agent_id: str) -> Dict[str, Any]:
        # Try cache first
        cached = await cache_service.get_agent_config(agent_id)
        if cached:
            return cached
        
        async for session in get_db():
            stmt = select(Agent).where(Agent.id == uuid.UUID(agent_id))
            result = await session.execute(stmt)
            agent = result.scalar_one_or_none()
            
            if not agent:
                raise ValueError(f"Agent {agent_id} not found")
                
            # Fetch external DB details
            stmt_db = select(AgentExternalDbCredentials).where(AgentExternalDbCredentials.agentId == agent.id)
            result_db = await session.execute(stmt_db)
            db_creds = result_db.scalar_one_or_none()
            
            config = {
                "id": str(agent.id),
                "organizationId": str(agent.organizationId) if agent.organizationId else None,
                "name": agent.name,
                "description": agent.description,
                "maxResultsLimit": agent.maxResultsLimit,
                "timeoutSeconds": agent.timeoutSeconds,
                "customDictionary": agent.customDictionary,
                "dbType": db_creds.dbType if db_creds else "postgresql",
                "llmProvider": agent.llmProvider or "openai",
                "llmModel": agent.llmModel or "gpt-4-turbo-preview",
                "llmTemperature": float(agent.llmTemperature) if agent.llmTemperature else 0.0,
                "tags": agent.tags or []
            }
            
            # Cache the config
            await cache_service.set_agent_config(agent_id, config)
            return config

    async def get_agent_enriched_metadata(self, agent_id: str) -> Dict[str, Any]:
        """
        Fetch enriched schema with all metadata for AI query pipeline.
        Python implementation - builds schema from database tables.
        Returns combined descriptions, hints, and visibility/sensitivity settings.
        """
        # Try cache first
        cached = await cache_service.get_schema(agent_id)
        if cached:
            return cached
        
        async for session in get_db():
            try:
                agent_uuid = uuid.UUID(agent_id)
                
                # Fetch all tables for this agent (only visible ones)
                tables_stmt = select(AgentTable).where(
                    AgentTable.agentId == agent_uuid,
                    AgentTable.isVisible == True
                ).order_by(AgentTable.tableName)
                
                tables_result = await session.execute(tables_stmt)
                tables = tables_result.scalars().all()
                
                if not tables:
                    logger.warning("No visible tables found for agent", agent_id=agent_id)
                    return {"tables": [], "relationships": []}
                
                # Build tables array
                tables_data = []
                for table in tables:
                    # Fetch columns for this table (only visible ones)
                    columns_stmt = select(AgentColumn).where(
                        AgentColumn.tableId == table.id,
                        AgentColumn.isVisible == True
                    ).order_by(AgentColumn.columnName)
                    
                    columns_result = await session.execute(columns_stmt)
                    columns = columns_result.scalars().all()
                    
                    # Build columns array
                    columns_data = []
                    for col in columns:
                        # Combine descriptions
                        description = self._combine_descriptions(
                            col.originalComment,
                            col.adminDescription
                        )
                        
                        columns_data.append({
                            "name": col.columnName,
                            "type": col.dataType,
                            "nullable": col.isNullable,
                            "primaryKey": col.isPrimaryKey,
                            "foreignKey": col.isForeignKey,
                            "unique": col.isUnique,
                            "indexed": col.isIndexed,
                            "defaultValue": col.defaultValue,
                            "description": description,
                            "semanticHints": col.semanticHints,
                            "customPrompt": col.customPrompt,
                            "isVisible": col.isVisible,
                            "isQueryable": col.isQueryable,
                            "isSensitive": col.isSensitive,
                            "sensitivityLevel": col.sensitivityOverride,
                            "maskingStrategy": col.maskingStrategyOverride
                        })
                    
                    # Combine table descriptions
                    table_description = self._combine_descriptions(
                        table.originalComment,
                        table.adminDescription
                    )
                    
                    tables_data.append({
                        "name": table.tableName,
                        "schema": table.schemaName,
                        "description": table_description,
                        "semanticHints": table.semanticHints,
                        "customPrompt": table.customPrompt,
                        "isVisible": table.isVisible,
                        "isQueryable": table.isQueryable,
                        "rowCountEstimate": table.rowCountEstimate,
                        "columns": columns_data
                    })
                
                # Fetch relationships
                relationships_stmt = select(AgentRelationship).where(
                    AgentRelationship.agentId == agent_uuid,
                    AgentRelationship.isActive == True
                )
                
                relationships_result = await session.execute(relationships_stmt)
                relationships = relationships_result.scalars().all()
                
                # Build relationships array
                relationships_data = []
                for rel in relationships:
                    # Fetch source and target table/column names
                    source_table_stmt = select(AgentTable).where(AgentTable.id == rel.sourceTableId)
                    source_table_result = await session.execute(source_table_stmt)
                    source_table = source_table_result.scalar_one_or_none()
                    
                    source_col_stmt = select(AgentColumn).where(AgentColumn.id == rel.sourceColumnId)
                    source_col_result = await session.execute(source_col_stmt)
                    source_col = source_col_result.scalar_one_or_none()
                    
                    target_table_stmt = select(AgentTable).where(AgentTable.id == rel.targetTableId)
                    target_table_result = await session.execute(target_table_stmt)
                    target_table = target_table_result.scalar_one_or_none()
                    
                    target_col_stmt = select(AgentColumn).where(AgentColumn.id == rel.targetColumnId)
                    target_col_result = await session.execute(target_col_stmt)
                    target_col = target_col_result.scalar_one_or_none()
                    
                    if source_table and source_col and target_table and target_col:
                        relationships_data.append({
                            "sourceTable": source_table.tableName,
                            "sourceColumn": source_col.columnName,
                            "targetTable": target_table.tableName,
                            "targetColumn": target_col.columnName,
                            "type": rel.relationshipType,
                            "constraintName": rel.originalConstraintName
                        })
                
                schema = {
                    "tables": tables_data,
                    "relationships": relationships_data
                }
                
                logger.info(
                    "Schema metadata loaded",
                    agent_id=agent_id,
                    table_count=len(tables_data),
                    relationship_count=len(relationships_data)
                )
                
                # Cache the schema
                await cache_service.set_schema(agent_id, schema)
                return schema
                
            except Exception as e:
                logger.error("Failed to fetch enriched schema", agent_id=agent_id, error=str(e), error_type=type(e).__name__)
                # Fallback to empty schema
                return {"tables": [], "relationships": []}
    
    def _combine_descriptions(self, original_comment: Optional[str], admin_description: Optional[str]) -> Optional[str]:
        """Combine original DB comment and admin description naturally"""
        if original_comment and admin_description:
            return f"{original_comment}. {admin_description}"
        elif original_comment:
            return original_comment
        elif admin_description:
            return admin_description
        else:
            return None

    @staticmethod
    def json_serializer(obj):
        """JSON serializer for objects not serializable by default json code"""
        if isinstance(obj, datetime):
            return obj.isoformat()
        if isinstance(obj, uuid.UUID):
            return str(obj)
        if hasattr(obj, '__dict__'):
            return obj.__dict__
        return str(obj)

    async def get_agent_sensitivity(self, agent_id: str) -> Dict[str, Any]:
        """
        Fetch both global and agent-specific sensitivity rules.
        Returns format compatible with SensitivityRegistry.
        Excludes global rules that are disabled at the agent level.
        """
        async for session in get_db():
            try:
                # Fetch agent to get disabled sensitivity rules
                agent_stmt = select(Agent).where(Agent.id == uuid.UUID(agent_id))
                agent_result = await session.execute(agent_stmt)
                agent = agent_result.scalar_one_or_none()

                # Get list of disabled rule IDs (empty if agent not found)
                disabled_rule_ids = set(agent.disabledSensitivityRules) if agent and agent.disabledSensitivityRules else set()

                # Fetch global rules
                global_stmt = select(SensitiveFieldRegistryGlobal).where(
                    SensitiveFieldRegistryGlobal.isActive == True
                )
                global_result = await session.execute(global_stmt)
                global_rules = global_result.scalars().all()

                # Fetch agent-specific rules
                agent_rules_stmt = select(SensitiveFieldRegistryAgent).where(
                    SensitiveFieldRegistryAgent.agentId == uuid.UUID(agent_id),
                    SensitiveFieldRegistryAgent.isActive == True
                )
                agent_rules_result = await session.execute(agent_rules_stmt)
                agent_rules = agent_rules_result.scalars().all()

                # Fetch forbidden fields
                forbidden_stmt = select(ForbiddenField).where(
                    ForbiddenField.agentId == uuid.UUID(agent_id),
                    ForbiddenField.isActive == True
                )
                forbidden_result = await session.execute(forbidden_stmt)
                forbidden_fields = forbidden_result.scalars().all()

                # Filter out disabled global rules
                active_global_rules = [rule for rule in global_rules if str(rule.id) not in disabled_rule_ids]

                logger.info(
                    "Loaded sensitivity rules",
                    agent_id=agent_id,
                    global_count=len(active_global_rules),
                    disabled_count=len(disabled_rule_ids),
                    agent_count=len(agent_rules),
                    forbidden_count=len(forbidden_fields)
                )

                result_dict = {
                    "globalRules": [
                        {
                            "id": str(rule.id),
                            "patternType": rule.patternType,
                            "patternValue": rule.patternValue,
                            "patternRegex": rule.patternRegex,
                            "sensitivityLevel": rule.sensitivityLevel,
                            "maskingStrategy": rule.maskingStrategy,
                            "description": rule.description,
                            "isActive": rule.isActive
                        }
                        for rule in active_global_rules
                    ],
                    "agentRules": [
                        {
                            "id": str(rule.id),
                            "columnId": str(rule.columnId) if rule.columnId else None,
                            "patternType": rule.patternType,
                            "patternValue": rule.patternValue,
                            "patternRegex": rule.patternRegex,
                            "sensitivityLevel": rule.sensitivityLevel,
                            "maskingStrategy": rule.maskingStrategy,
                            "description": rule.description,
                            "isActive": rule.isActive
                        }
                        for rule in agent_rules
                    ],
                    "forbiddenFields": [
                        {
                            "id": str(field.id),
                            "table": field.tablePattern,
                            "column": field.columnPattern,
                            "reason": field.reason
                        }
                        for field in forbidden_fields
                    ]
                }
                
                # Cache the rules
                await cache_service.set_agent_sensitivity(agent_id, result_dict, ttl=300)
                return result_dict
            except Exception as e:
                logger.error("Failed to load sensitivity rules", error=str(e), agent_id=agent_id)
                # Return empty rules on error to avoid breaking pipeline
                return {
                    "globalRules": [],
                    "agentRules": [],
                    "forbiddenFields": []
                }

    async def get_connection_details(self, agent_id: str) -> Dict[str, Any]:
        # Try cache first
        cached = await cache_service.get_connection_details(agent_id)
        if cached:
            # Decrypt password from cached encrypted password
            try:
                if "encryptedPassword" in cached:
                    cached["password"] = encryption_service.decrypt(cached["encryptedPassword"])
                return cached
            except Exception as e:
                logger.warning("Failed to decrypt cached password", agent_id=agent_id, error=str(e))
                # Fallback to DB fetch if cache extraction fails
        
        async for session in get_db():
            stmt = select(AgentExternalDbCredentials).where(
                AgentExternalDbCredentials.agentId == uuid.UUID(agent_id)
            )
            result = await session.execute(stmt)
            creds = result.scalar_one_or_none()
            
            if not creds:
                raise ValueError(f"No credentials found for agent {agent_id}")
            
            # Create connection details with ENCRYPTED password for caching
            connection_details_cache = {
                "dbType": creds.dbType,
                "host": creds.host,
                "port": creds.port,
                "database": creds.databaseName,
                "username": creds.username,
                "encryptedPassword": creds.encryptedPassword, # Store encrypted
                "sslEnabled": creds.sslEnabled,
                "ssl": {
                    "enabled": creds.sslEnabled,
                    "ca": creds.sslCaCert
                }
            }
            
            # Cache the version with ENCRYPTED password
            await cache_service.set_connection_details(agent_id, connection_details_cache, ttl=300)
            
            # Create return version with DECRYPTED password
            try:
                decrypted_password = encryption_service.decrypt(creds.encryptedPassword)
                connection_details_return = connection_details_cache.copy()
                connection_details_return["password"] = decrypted_password
                return connection_details_return
            except Exception as e:
                logger.error("Failed to decrypt password", agent_id=agent_id, error=str(e))
                raise ValueError(f"Failed to decrypt database password: {str(e)}")

    async def update_agent_last_used(self, agent_id: str) -> None:
        async for session in get_db():
            try:
                # Use direct UPDATE instead of a stored function to avoid missing function errors
                stmt = text("""
                    UPDATE agents 
                    SET query_count = query_count + 1, 
                        last_used_at = NOW() 
                    WHERE id = :agent_id
                """)
                await session.execute(stmt, {"agent_id": agent_id})
                await session.commit()
            except Exception as e:
                logger.error("Failed to update last used", error=str(e))

    async def update_api_key_usage(self, api_key_id: str) -> None:
        async for session in get_db():
            try:
                # Use raw SQL to match the incremental update pattern
                stmt = text("""
                    UPDATE agent_api_keys 
                    SET request_count = request_count + 1, 
                        last_used_at = NOW() 
                    WHERE id = :api_key_id
                """)
                await session.execute(stmt, {"api_key_id": api_key_id})
                await session.commit()
                logger.debug("API key usage updated", api_key_id=api_key_id)
            except Exception as e:
                logger.error("Failed to update API key usage", error=str(e), api_key_id=api_key_id)

    async def search_similar_vectors(self, agent_id: str, vector: List[float], limit: int = 10) -> List[Dict[str, Any]]:
        """Search for similar schema embeddings using vector similarity with caching"""
        # Try cache first (use first 10 dimensions as cache key)
        query_str = json.dumps(vector[:10])
        cached = await cache_service.get_embedding_search(agent_id, query_str, limit)
        if cached:
            return cached
        
        async for session in get_db():
            try:
                # Convert to pgvector format
                vector_str = '[' + ','.join(map(str, vector)) + ']'
                
                # Use ACTUAL database column names (database schema differs from Python model!)
                # OPTIMIZED: Filter for target_type = 'table' directly in database
                query = f"""
                    SELECT 
                        id, 
                        agent_id, 
                        target_type,
                        target_id,
                        embedding_text,
                        1 - (embedding_vector <=> '{vector_str}'::vector) as similarity
                    FROM agent_schema_embeddings
                    WHERE agent_id = :agent_id_param
                      AND target_type = 'table'
                    ORDER BY embedding_vector <=> '{vector_str}'::vector
                    LIMIT :limit_param
                """
                
                from sqlalchemy import bindparam
                stmt = text(query).bindparams(
                    bindparam('agent_id_param', type_=UUID),
                    bindparam('limit_param', type_=Integer)
                )
                
                result = await session.execute(stmt, {
                    "agent_id_param": uuid.UUID(agent_id),
                    "limit_param": limit
                })
                
                rows = result.fetchall()
                
                # Build results with metadata from database joins
                results = []
                for row in rows:
                    # Build metadata by fetching table/column info
                    metadata = {}
                    
                    if row.target_type == "table":
                        # Fetch table name
                        table_stmt = select(AgentTable).where(AgentTable.id == row.target_id)
                        table_result = await session.execute(table_stmt)
                        table = table_result.scalar_one_or_none()
                        if table:
                            metadata = {"table_name": table.tableName}
                    
                    elif row.target_type == "column":
                        # Fetch column and table name
                        col_stmt = select(AgentColumn).where(AgentColumn.id == row.target_id)
                        col_result = await session.execute(col_stmt)
                        col = col_result.scalar_one_or_none()
                        if col:
                            # Get table name
                            table_stmt = select(AgentTable).where(AgentTable.id == col.tableId)
                            table_result = await session.execute(table_stmt)
                            table = table_result.scalar_one_or_none()
                            if table:
                                metadata = {
                                    "table_name": table.tableName,
                                    "column_name": col.columnName
                                }
                    
                    results.append({
                        "id": str(row.id),
                        "agent_id": str(row.agent_id),
                        "target_type": row.target_type,
                        "target_id": str(row.target_id),
                        "text": row.embedding_text,
                        "metadata": metadata,
                        "similarity": float(row.similarity)
                    })
                
                # Enhanced logging to see actual similarity scores
                if results:
                    logger.info(
                        "Vector search completed",
                        total_results=len(results),
                        top_5_similarities=[r["similarity"] for r in results[:5]],
                        top_5_texts=[r["text"][:50] if r["text"] else "" for r in results[:5]],
                        top_5_types=[r["target_type"] for r in results[:5]]
                    )
                else:
                    logger.warning("Vector search returned no results", agent_id=agent_id)
                
                # Cache the results
                await cache_service.set_embedding_search(agent_id, query_str, limit, results)
                return results
            except Exception as e:
                logger.error("Vector search failed", error=str(e), agent_id=agent_id, error_type=type(e).__name__)
                return []

    async def create_conversation(self, agent_id: str, user_id: Optional[str] = None, api_key_id: Optional[str] = None, title: Optional[str] = None) -> Dict[str, Any]:
        async for session in get_db():
            from db.models import Conversation
            try:
                # If no user_id, we might want to allow anonymous convos if logic permits, 
                # but schema has nullable user_id, so it's fine.
                conv = Conversation(
                    agentId=uuid.UUID(agent_id),
                    userId=uuid.UUID(user_id) if user_id else None,
                    apiKeyId=uuid.UUID(api_key_id) if api_key_id else None,
                    title=title or "New Conversation"
                )
                session.add(conv)
                await session.flush()
                await session.refresh(conv)
                await session.commit()
                
                return {
                    "id": str(conv.id),
                    "agent_id": str(conv.agentId),
                    "user_id": str(conv.userId) if conv.userId else None,
                    "api_key_id": str(conv.apiKeyId) if conv.apiKeyId else None,
                    "title": conv.title,
                    "created_at": conv.createdAt.isoformat()
                }
            except Exception as e:
                logger.error("Failed to create conversation", error=str(e))
                raise

    async def add_message(
        self, 
        conversation_id: str, 
        role: str, 
        content: str, 
        metadata: Optional[Dict[str, Any]] = None,
        thread_id: Optional[str] = None  # NEW
    ) -> Dict[str, Any]:
        async for session in get_db():
            from db.models import Message, Conversation
            try:
                msg = Message(
                    conversationId=uuid.UUID(conversation_id),
                    role=role,
                    content=content,
                    metadata_=metadata or {},
                    threadId=thread_id  # NEW
                )
                session.add(msg)
                
                # CRITICAL: Update conversation updated_at for sorting
                stmt = update(Conversation).where(Conversation.id == uuid.UUID(conversation_id)).values(updatedAt=datetime.now())
                await session.execute(stmt)
                
                await session.commit()
                
                return {
                    "id": str(msg.id),
                    "role": msg.role,
                    "content": msg.content,
                    "thread_id": msg.threadId,  # NEW
                    "created_at": msg.createdAt.isoformat()
                }
            except Exception as e:
                logger.error("Failed to add message", error=str(e))
                raise

    async def get_conversation_history(self, conversation_id: str, limit: int = 50) -> List[Dict[str, Any]]:
        async for session in get_db():
            from db.models import Message, Conversation
            try:
                stmt = select(Message).where(
                    Message.conversationId == uuid.UUID(conversation_id)
                ).order_by(Message.createdAt.asc()).limit(limit)
                
                result = await session.execute(stmt)
                messages = result.scalars().all()
                
                return [{
                    "id": str(msg.id),
                    "role": msg.role,
                    "content": msg.content,
                    "metadata": msg.metadata_,
                    "created_at": msg.createdAt.isoformat()
                } for msg in messages]
            except Exception as e:
                logger.error("Failed to get conversation history", error=str(e))
                raise

    async def get_active_workflow(self, agent_id: str) -> Optional[Dict[str, Any]]:
        """Get the currently active (published) workflow for an agent."""
        async for session in get_db():
            from db.models import AgentWorkflow, WorkflowStatus
            try:
                # Query for the latest published workflow
                stmt = select(AgentWorkflow).where(
                    AgentWorkflow.agentId == uuid.UUID(agent_id),
                    AgentWorkflow.status == WorkflowStatus.published
                ).order_by(AgentWorkflow.createdAt.desc()).limit(1)
                
                result = await session.execute(stmt)
                workflow = result.scalar_one_or_none()
                
                if workflow:
                    return {
                        "id": str(workflow.id),
                        "name": workflow.name,
                        "version": workflow.version
                    }
                return None
            except Exception as e:
                logger.error("Failed to get active workflow", error=str(e), agent_id=agent_id)
                return None

    # Thread Management Methods (NEW)
    
    async def get_thread_history(
        self,
        thread_id: str,
        limit: int = 10
    ) -> List[Dict[str, Any]]:
        """
        Get chat history for a specific thread only.
        Returns messages in chronological order.
        """
        async for session in get_db():
            from db.models import Message, Conversation
            try:
                stmt = select(Message).where(
                    Message.threadId == thread_id
                ).order_by(Message.createdAt.desc()).limit(limit)
                
                result = await session.execute(stmt)
                messages = result.scalars().all()
                
                # Return in chronological order (oldest first)
                return [{
                    "role": msg.role.value,
                    "content": msg.content,
                    "metadata": msg.metadata_
                } for msg in reversed(messages)]
            except Exception as e:
                logger.error("Failed to get thread history", error=str(e), thread_id=thread_id)
                raise

    async def create_thread(
        self,
        conversation_id: str,
        thread_id: str,
        initial_query: str
    ) -> Dict[str, Any]:
        """Create a new query thread."""
        async for session in get_db():
            from db.models import QueryThread
            try:
                thread = QueryThread(
                    conversationId=uuid.UUID(conversation_id),
                    threadId=thread_id,
                    initialQuery=initial_query,
                    iterationCount=1,
                    status="active"
                )
                session.add(thread)
                await session.commit()
                
                return {
                    "id": str(thread.id),
                    "thread_id": thread.threadId,
                    "conversation_id": str(thread.conversationId),
                    "initial_query": thread.initialQuery
                }
            except Exception as e:
                logger.error("Failed to create thread", error=str(e), thread_id=thread_id)
                raise

    async def save_thread_state(
        self,
        thread_id: str,
        conversation_id: str,
        state: Dict[str, Any]
    ):
        """Save thread state for refinement continuity and conversational flow."""
        async for session in get_db():
            from db.models import QueryThread
            try:
                stmt = select(QueryThread).where(QueryThread.threadId == thread_id)
                result = await session.execute(stmt)
                thread = result.scalar_one_or_none()

                if thread:
                    # Update existing thread
                    thread.currentSql = state.get("generated_sql")
                    thread.iterationCount = state.get("iteration_count", 1)
                    thread.updatedAt = datetime.now()

                    # Store canonical query and results in metadata
                    # CRITICAL: Create a copy of metadata dict. modifying in place typically fails
                    # to trigger SQLAlchemy update detection for JSON fields.
                    metadata = dict(thread.metadata_ or {})
                    metadata["canonical_query"] = state.get("canonical_query")
                    metadata["sanitized_results"] = state.get("sanitized_results")
                    metadata["relevant_schema"] = state.get("relevant_schema")  # CRITICAL: Save for refinements
                    metadata["pinned_schema"] = state.get("pinned_schema")  # CRITICAL: Save pinned schema from validator

                    # CRITICAL: Save clarification state for conversational flow
                    metadata["awaiting_clarification"] = state.get("awaiting_clarification", False)
                    metadata["pending_questions"] = state.get("pending_questions")
                    metadata["clarification_context"] = state.get("clarification_context")
                    metadata["original_user_message"] = state.get("original_user_message")

                    thread.metadata_ = metadata
                else:
                    # Create new thread
                    thread = QueryThread(
                        conversationId=uuid.UUID(conversation_id),
                        threadId=thread_id,
                        initialQuery=state.get("user_message", ""),
                        currentSql=state.get("generated_sql"),
                        iterationCount=state.get("iteration_count", 1),
                        metadata_={
                            "canonical_query": state.get("canonical_query"),
                            "sanitized_results": state.get("sanitized_results"),
                            "relevant_schema": state.get("relevant_schema"),  # CRITICAL: Save for refinements
                            "pinned_schema": state.get("pinned_schema"),  # CRITICAL: Save pinned schema from validator
                            # Clarification state
                            "awaiting_clarification": state.get("awaiting_clarification", False),
                            "pending_questions": state.get("pending_questions"),
                            "clarification_context": state.get("clarification_context"),
                            "original_user_message": state.get("original_user_message")
                        }
                    )
                    session.add(thread)

                await session.commit()
                logger.info("Thread state saved", thread_id=thread_id, iteration=state.get("iteration_count", 1),
                           awaiting_clarification=state.get("awaiting_clarification", False))
            except Exception as e:
                logger.error("Failed to save thread state", error=str(e), thread_id=thread_id)
                raise

    async def get_thread_state(self, thread_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve thread state for refinement and conversational flow."""
        async for session in get_db():
            from db.models import QueryThread
            try:
                stmt = select(QueryThread).where(QueryThread.threadId == thread_id)
                result = await session.execute(stmt)
                thread = result.scalar_one_or_none()

                if not thread:
                    return None

                metadata = thread.metadata_ or {}
                return {
                    "canonical_query": metadata.get("canonical_query"),
                    "generated_sql": thread.currentSql,
                    "sanitized_results": metadata.get("sanitized_results"),
                    "relevant_schema": metadata.get("relevant_schema"),  # CRITICAL: Load for refinements
                    "pinned_schema": metadata.get("pinned_schema"),  # CRITICAL: Load pinned schema from validator
                    "iteration_count": thread.iterationCount,
                    "user_message": thread.initialQuery,
                    "last_query_user_message": metadata.get("last_query_user_message", thread.initialQuery),
                    # Clarification state for conversational flow
                    "awaiting_clarification": metadata.get("awaiting_clarification", False),
                    "pending_questions": metadata.get("pending_questions"),
                    "clarification_context": metadata.get("clarification_context"),
                    "original_user_message": metadata.get("original_user_message")
                }
            except Exception as e:
                logger.error("Failed to get thread state", error=str(e), thread_id=thread_id)
                raise

    async def get_schema_embeddings(self, agent_id: str) -> Dict[str, Any]:
        """
        Fetch all pre-computed schema embeddings for an agent from database.
        Used by embedding cache to avoid regenerating embeddings.
        
        Args:
            agent_id: Agent ID
            
        Returns:
            {
                "tables": {
                    table_name: {
                        "embedding": [float],
                        "content": str
                    }
                },
                "columns": {
                    "table.column": {
                        "embedding": [float],
                        "content": str
                    }
                }
            }
        """
        try:
            async for session in get_db():
                # Fetch all embeddings for this agent
                stmt = select(AgentSchemaEmbedding).where(
                    AgentSchemaEmbedding.agentId == uuid.UUID(agent_id)
                )
                result = await session.execute(stmt)
                embeddings = result.scalars().all()
                
                # Organize by type
                tables_emb = {}
                columns_emb = {}
                
                for emb in embeddings:
                    if emb.targetType == "table":
                        # Get table name from target_id
                        table_stmt = select(AgentTable).where(AgentTable.id == emb.targetId)
                        table_result = await session.execute(table_stmt)
                        table = table_result.scalar_one_or_none()
                        
                        if table:
                            tables_emb[table.tableName.lower()] = {
                                "embedding": list(emb.embeddingVector) if emb.embeddingVector is not None else [],
                                "content": emb.embeddingText
                            }
                    
                    elif emb.targetType == "column":
                        # Get column and table names from target_id
                        col_stmt = select(AgentColumn).where(AgentColumn.id == emb.targetId)
                        col_result = await session.execute(col_stmt)
                        col = col_result.scalar_one_or_none()
                        
                        if col:
                            # Get table name
                            table_stmt = select(AgentTable).where(AgentTable.id == col.tableId)
                            table_result = await session.execute(table_stmt)
                            table = table_result.scalar_one_or_none()
                            
                            if table:
                                key = f"{table.tableName}.{col.columnName}".lower()
                                columns_emb[key] = {
                                    "embedding": list(emb.embeddingVector) if emb.embeddingVector is not None else [],
                                    "content": emb.embeddingText
                                }
                
                logger.info(
                    "Fetched schema embeddings from database",
                    agent_id=agent_id,
                    tables_count=len(tables_emb),
                    columns_count=len(columns_emb)
                )
                
                return {
                    "tables": tables_emb,
                    "columns": columns_emb
                }
        except Exception as e:
            logger.error("Failed to fetch schema embeddings", error=str(e), agent_id=agent_id)
            # Return empty structure on error
            return {"tables": {}, "columns": {}}

    # ============================================
    # Workflow Management Methods
    # ============================================

    async def get_published_workflow(self, agent_id: str, workflow_id: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """
        Get a published workflow for an agent.
        If workflow_id is provided, fetch that specific workflow.
        Otherwise, fetch the latest published workflow.
        """
        async for session in get_db():
            try:
                if workflow_id:
                    query = text("""
                        SELECT id, agent_id, name, description, version, status,
                               entry_node_id, settings, created_at, updated_at
                        FROM agent_workflows
                        WHERE id = :workflow_id
                          AND agent_id = :agent_id
                    """)
                    params = {"agent_id": agent_id, "workflow_id": workflow_id}
                else:
                    query = text("""
                        SELECT id, agent_id, name, description, version, status,
                               entry_node_id, settings, created_at, updated_at
                        FROM agent_workflows
                        WHERE agent_id = :agent_id
                          AND status = 'published'
                          AND workflow_type = 'custom'
                        ORDER BY version DESC
                        LIMIT 1
                    """)
                    params = {"agent_id": agent_id}

                result = await session.execute(query, params)
                row = result.fetchone()

                if not row:
                    return None

                return {
                    "id": str(row.id),
                    "agent_id": str(row.agent_id),
                    "name": row.name,
                    "description": row.description,
                    "version": row.version,
                    "status": row.status,
                    "entry_node_id": str(row.entry_node_id) if row.entry_node_id else None,
                    "settings": row.settings,
                    "created_at": row.created_at.isoformat() if row.created_at else None,
                    "updated_at": row.updated_at.isoformat() if row.updated_at else None,
                }
            except Exception as e:
                logger.error("Failed to get published workflow", error=str(e), agent_id=agent_id)
                return None

    async def get_workflow(self, workflow_id: str) -> Optional[Dict[str, Any]]:
        """Get a workflow by ID."""
        async for session in get_db():
            try:
                query = text("""
                    SELECT id, agent_id, name, description, version, status,
                           entry_node_id, settings, created_at, updated_at
                    FROM agent_workflows
                    WHERE id = :workflow_id
                """)
                result = await session.execute(query, {"workflow_id": workflow_id})
                row = result.fetchone()

                if not row:
                    return None

                return {
                    "id": str(row.id),
                    "agent_id": str(row.agent_id),
                    "name": row.name,
                    "description": row.description,
                    "version": row.version,
                    "status": row.status,
                    "entry_node_id": str(row.entry_node_id) if row.entry_node_id else None,
                    "settings": row.settings,
                }
            except Exception as e:
                logger.error("Failed to get workflow", error=str(e), workflow_id=workflow_id)
                return None

    async def get_workflow_nodes(self, workflow_id: str) -> List[Dict[str, Any]]:
        """Get all nodes for a workflow."""
        async for session in get_db():
            try:
                query = text("""
                    SELECT id, workflow_id, node_key, node_type, display_name,
                           position_x, position_y, config, prompt_override,
                           prompt_variables, input_template, output_template,
                           connector_id, is_enabled
                    FROM workflow_nodes
                    WHERE workflow_id = :workflow_id
                    ORDER BY created_at
                """)
                result = await session.execute(query, {"workflow_id": workflow_id})
                rows = result.fetchall()

                nodes = []
                for row in rows:
                    # Parse JSONB fields - handle both dict and string cases
                    config = row.config
                    if isinstance(config, str):
                        try:
                            config = json.loads(config) if config else {}
                        except json.JSONDecodeError:
                            config = {}

                    prompt_variables = row.prompt_variables
                    if isinstance(prompt_variables, str):
                        try:
                            prompt_variables = json.loads(prompt_variables) if prompt_variables else {}
                        except json.JSONDecodeError:
                            prompt_variables = {}

                    input_template = row.input_template
                    if isinstance(input_template, str):
                        try:
                            input_template = json.loads(input_template) if input_template else {}
                        except json.JSONDecodeError:
                            input_template = {}

                    output_template = row.output_template
                    if isinstance(output_template, str):
                        try:
                            output_template = json.loads(output_template) if output_template else {}
                        except json.JSONDecodeError:
                            output_template = {}

                    nodes.append({
                        "id": str(row.id),
                        "workflow_id": str(row.workflow_id),
                        "node_key": row.node_key,
                        "node_type": row.node_type,
                        "display_name": row.display_name,
                        "position_x": row.position_x,
                        "position_y": row.position_y,
                        "config": config,
                        "prompt_override": row.prompt_override,
                        "prompt_variables": prompt_variables,
                        "input_template": input_template,
                        "output_template": output_template,
                        "connector_id": str(row.connector_id) if row.connector_id else None,
                        "is_enabled": row.is_enabled,
                    })

                return nodes
            except Exception as e:
                logger.error("Failed to get workflow nodes", error=str(e), workflow_id=workflow_id)
                return []

    async def get_workflow_edges(self, workflow_id: str) -> List[Dict[str, Any]]:
        """Get all edges for a workflow."""
        async for session in get_db():
            try:
                query = text("""
                    SELECT id, workflow_id, source_node_id, target_node_id,
                           source_port, target_port, edge_type, condition, label
                    FROM workflow_edges
                    WHERE workflow_id = :workflow_id
                """)
                result = await session.execute(query, {"workflow_id": workflow_id})
                rows = result.fetchall()

                return [{
                    "id": str(row.id),
                    "workflow_id": str(row.workflow_id),
                    "source_node_id": str(row.source_node_id),
                    "target_node_id": str(row.target_node_id),
                    "source_port": row.source_port,
                    "target_port": row.target_port,
                    "edge_type": row.edge_type,
                    "condition": row.condition,
                    "label": row.label,
                } for row in rows]
            except Exception as e:
                logger.error("Failed to get workflow edges", error=str(e), workflow_id=workflow_id)
                return []

    async def get_connector(self, connector_id: str) -> Optional[Dict[str, Any]]:
        """Get connector with decrypted credentials."""
        async for session in get_db():
            try:
                query = text("""
                    SELECT id, agent_id, name, connector_type, config,
                           credentials_encrypted, is_active
                    FROM agent_connectors
                    WHERE id = :connector_id
                """)
                result = await session.execute(query, {"connector_id": connector_id})
                row = result.fetchone()

                if not row:
                    return None

                # Decrypt credentials
                decrypted_credentials = None
                if row.credentials_encrypted:
                    try:
                        decrypted_credentials = json.loads(
                            encryption_service.decrypt(row.credentials_encrypted)
                        )
                    except Exception as e:
                        logger.error("Failed to decrypt connector credentials", error=str(e))

                return {
                    "id": str(row.id),
                    "agent_id": str(row.agent_id),
                    "name": row.name,
                    "connector_type": row.connector_type,
                    "config": row.config,
                    "decrypted_credentials": decrypted_credentials,
                    "is_active": row.is_active,
                }
            except Exception as e:
                logger.error("Failed to get connector", error=str(e), connector_id=connector_id)
                return None

    async def create_workflow_execution(self, execution_data: Dict[str, Any]) -> None:
        """Create a workflow execution record."""
        async for session in get_db():
            try:
                query = text("""
                    INSERT INTO workflow_executions
                    (id, workflow_id, agent_id, session_id, status, input_data, started_at)
                    VALUES (:id, :workflow_id, :agent_id, :session_id, :status, :input_data, NOW())
                """)
                await session.execute(query, {
                    "id": execution_data["id"],
                    "workflow_id": execution_data["workflow_id"],
                    "agent_id": execution_data["agent_id"],
                    "session_id": execution_data["session_id"],
                    "status": execution_data["status"],
                    "input_data": json.dumps(execution_data.get("input_data", {}), default=self.json_serializer),
                })
                await session.commit()
            except Exception as e:
                logger.error("Failed to create workflow execution", error=str(e))

    async def update_workflow_execution(self, execution_id: str, updates: Dict[str, Any]) -> None:
        """Update a workflow execution record."""
        async for session in get_db():
            try:
                set_clauses = []
                params = {"execution_id": execution_id}

                if "status" in updates:
                    set_clauses.append("status = :status")
                    params["status"] = updates["status"]
                if "input_data" in updates:
                    set_clauses.append("input_data = :input_data")
                    params["input_data"] = json.dumps(updates["input_data"], default=self.json_serializer)
                if "output_data" in updates:
                    set_clauses.append("output_data = :output_data")
                    params["output_data"] = json.dumps(updates["output_data"], default=self.json_serializer)
                if "error_message" in updates:
                    set_clauses.append("error_message = :error_message")
                    params["error_message"] = updates["error_message"]
                if "completed_at" in updates:
                    set_clauses.append("completed_at = NOW()")

                if set_clauses:
                    query = text(f"""
                        UPDATE workflow_executions
                        SET {', '.join(set_clauses)}
                        WHERE id = :execution_id
                    """)
                    await session.execute(query, params)
                    await session.commit()
            except Exception as e:
                logger.error("Failed to update workflow execution", error=str(e))

    async def get_workflow_execution(self, execution_id: str) -> Optional[Dict[str, Any]]:
        """Get a workflow execution by ID."""
        async for session in get_db():
            try:
                query = text("""
                    SELECT id, workflow_id, agent_id, session_id, status,
                           input_data, output_data, error_message,
                           started_at, completed_at
                    FROM workflow_executions
                    WHERE id = :execution_id
                """)
                result = await session.execute(query, {"execution_id": execution_id})
                row = result.fetchone()

                if not row:
                    return None

                return {
                    "id": str(row.id),
                    "workflow_id": str(row.workflow_id),
                    "agent_id": str(row.agent_id),
                    "session_id": row.session_id,
                    "status": row.status,
                    "input_data": row.input_data,
                    "output_data": row.output_data,
                    "error_message": row.error_message,
                    "started_at": row.started_at.isoformat() if row.started_at else None,
                    "completed_at": row.completed_at.isoformat() if row.completed_at else None,
                }
            except Exception as e:
                logger.error("Failed to get workflow execution", error=str(e))
                return None

    async def create_node_execution(self, node_execution_data: Dict[str, Any]) -> None:
        """Create a node execution record."""
        async for session in get_db():
            try:
                query = text("""
                    INSERT INTO workflow_node_executions
                    (id, execution_id, node_key, node_type, input_state,
                     output_state, duration_ms, status, error_message, started_at, execution_order)
                    VALUES (:id, :execution_id, :node_key, :node_type, :input_state,
                            :output_state, :duration_ms, :status, :error_message, NOW(), :execution_order)
                """)
                await session.execute(query, {
                    "id": node_execution_data["id"],
                    "execution_id": node_execution_data["execution_id"],
                    "node_key": node_execution_data["node_key"],
                    "node_type": node_execution_data["node_type"],
                    "input_state": json.dumps(node_execution_data.get("input_snapshot", {}), default=self.json_serializer),
                    "output_state": json.dumps(node_execution_data.get("output_snapshot", {}), default=self.json_serializer),
                    "duration_ms": node_execution_data.get("duration_ms", 0),
                    "status": node_execution_data["status"],
                    "error_message": node_execution_data.get("error_message"),
                    "execution_order": node_execution_data.get("execution_order", 0),
                })
                await session.commit()
            except Exception as e:
                logger.error("Failed to create node execution", error=str(e))

    async def get_node_executions(self, execution_id: str) -> List[Dict[str, Any]]:
        """Get all node executions for a workflow execution."""
        async for session in get_db():
            try:
                query = text("""
                    SELECT id, execution_id, node_key, node_type,
                           input_state as input_snapshot, output_state as output_snapshot, duration_ms,
                           status, error_message, started_at as executed_at
                    FROM workflow_node_executions
                    WHERE execution_id = :execution_id
                    ORDER BY started_at
                """)
                result = await session.execute(query, {"execution_id": execution_id})
                rows = result.fetchall()

                return [{
                    "id": str(row.id),
                    "execution_id": str(row.execution_id),
                    "node_key": row.node_key,
                    "node_type": row.node_type,
                    "input_snapshot": row.input_snapshot,
                    "output_snapshot": row.output_snapshot,
                    "duration_ms": row.duration_ms,
                    "status": row.status,
                    "error_message": row.error_message,
                    "executed_at": row.executed_at.isoformat() if row.executed_at else None,
                } for row in rows]
            except Exception as e:
                logger.error("Failed to get node executions", error=str(e))
                return []

    async def get_workflow_executions(
        self,
        workflow_id: str,
        limit: int = 50,
        offset: int = 0
    ) -> List[Dict[str, Any]]:
        """Get execution history for a workflow."""
        async for session in get_db():
            try:
                query = text("""
                    SELECT id, workflow_id, agent_id, session_id, status,
                           started_at, completed_at, error_message
                    FROM workflow_executions
                    WHERE workflow_id = :workflow_id
                    ORDER BY started_at DESC
                    LIMIT :limit OFFSET :offset
                """)
                result = await session.execute(query, {
                    "workflow_id": workflow_id,
                    "limit": limit,
                    "offset": offset,
                })
                rows = result.fetchall()

                return [{
                    "id": str(row.id),
                    "workflow_id": str(row.workflow_id),
                    "agent_id": str(row.agent_id),
                    "session_id": row.session_id,
                    "status": row.status,
                    "started_at": row.started_at.isoformat() if row.started_at else None,
                    "completed_at": row.completed_at.isoformat() if row.completed_at else None,
                    "error_message": row.error_message,
                } for row in rows]
            except Exception as e:
                logger.error("Failed to get workflow executions", error=str(e))
                return []

    # ============================================
    # Knowledge Base Methods
    # ============================================

    async def get_knowledge_document(self, document_id: str) -> Optional[Dict[str, Any]]:
        """Get a knowledge document by ID."""
        async for session in get_db():
            try:
                query = text("""
                    SELECT id, organization_id, document_group_id, version, is_latest,
                           title, name, original_filename, source_type, source_url,
                           file_type, file_size_bytes, file_path, status, chunk_count,
                           error_message, chunk_size, chunk_overlap, description,
                           tags, custom_metadata, created_by, created_at, updated_at, processed_at
                    FROM knowledge_documents
                    WHERE id = :document_id
                """)
                result = await session.execute(query, {"document_id": document_id})
                row = result.fetchone()

                if not row:
                    return None

                return {
                    "id": str(row.id),
                    "organization_id": str(row.organization_id),
                    "document_group_id": str(row.document_group_id),
                    "version": row.version,
                    "is_latest": row.is_latest,
                    "title": row.title,
                    "name": row.name,
                    "original_filename": row.original_filename,
                    "source_type": row.source_type,
                    "source_url": row.source_url,
                    "file_type": row.file_type,
                    "file_size_bytes": row.file_size_bytes,
                    "file_path": row.file_path,
                    "status": row.status,
                    "chunk_count": row.chunk_count,
                    "error_message": row.error_message,
                    "chunk_size": row.chunk_size,
                    "chunk_overlap": row.chunk_overlap,
                    "description": row.description,
                    "tags": row.tags,
                    "custom_metadata": row.custom_metadata,
                    "created_by": str(row.created_by) if row.created_by else None,
                    "created_at": row.created_at.isoformat() if row.created_at else None,
                    "updated_at": row.updated_at.isoformat() if row.updated_at else None,
                    "processed_at": row.processed_at.isoformat() if row.processed_at else None,
                }
            except Exception as e:
                logger.error("Failed to get knowledge document", error=str(e), document_id=document_id)
                return None

    async def update_knowledge_document(self, document_id: str, updates: Dict[str, Any]) -> None:
        """Update a knowledge document."""
        async for session in get_db():
            try:
                set_clauses = []
                params = {"document_id": document_id}

                if "status" in updates:
                    set_clauses.append("status = :status")
                    params["status"] = updates["status"]
                if "chunk_count" in updates:
                    set_clauses.append("chunk_count = :chunk_count")
                    params["chunk_count"] = updates["chunk_count"]
                if "error_message" in updates:
                    set_clauses.append("error_message = :error_message")
                    params["error_message"] = updates["error_message"]
                if "processed_at" in updates:
                    set_clauses.append("processed_at = :processed_at")
                    params["processed_at"] = updates["processed_at"]

                set_clauses.append("updated_at = NOW()")

                if set_clauses:
                    query = text(f"""
                        UPDATE knowledge_documents
                        SET {', '.join(set_clauses)}
                        WHERE id = :document_id
                    """)
                    await session.execute(query, params)
                    await session.commit()
            except Exception as e:
                logger.error("Failed to update knowledge document", error=str(e), document_id=document_id)

    async def create_knowledge_vector(self, vector_data: Dict[str, Any]) -> None:
        """Create a knowledge vector (chunk with embedding)."""
        async for session in get_db():
            try:
                # Convert embedding list to PostgreSQL vector format
                embedding = vector_data.get("embedding_vector", [])
                embedding_str = f"[{','.join(str(x) for x in embedding)}]"

                query = text("""
                    INSERT INTO knowledge_vectors
                    (id, document_id, organization_id, chunk_index, chunk_text,
                     embedding_vector, embedding_model, page_number, section_title,
                     token_count, metadata, created_at)
                    VALUES (:id, :document_id, :organization_id, :chunk_index, :chunk_text,
                            CAST(:embedding_vector AS vector), :embedding_model, :page_number, :section_title,
                            :token_count, :metadata, NOW())
                """)
                await session.execute(query, {
                    "id": vector_data["id"],
                    "document_id": vector_data["document_id"],
                    "organization_id": vector_data["organization_id"],
                    "chunk_index": vector_data["chunk_index"],
                    "chunk_text": vector_data["chunk_text"],
                    "embedding_vector": embedding_str,
                    "embedding_model": vector_data.get("embedding_model", "text-embedding-3-small"),
                    "page_number": vector_data.get("page_number"),
                    "section_title": vector_data.get("section_title"),
                    "token_count": vector_data.get("token_count"),
                    "metadata": json.dumps(vector_data.get("metadata", {}), default=self.json_serializer),
                })
                await session.commit()
            except Exception as e:
                logger.error("Failed to create knowledge vector", error=str(e))

    async def search_knowledge_vectors(
        self,
        query_embedding: List[float],
        organization_id: str,
        top_k: int = 5,
        similarity_threshold: float = 0.7,
        document_ids: Optional[List[str]] = None,
        latest_only: bool = True,
    ) -> List[Dict[str, Any]]:
        """
        Search knowledge vectors using cosine similarity.

        Args:
            query_embedding: The query embedding vector
            organization_id: Filter by organization
            top_k: Number of results to return
            similarity_threshold: Minimum similarity score
            document_ids: Optional filter by specific document IDs
            latest_only: Only search in latest document versions

        Returns:
            List of matching chunks with similarity scores
        """
        async for session in get_db():
            try:
                embedding_str = f"[{','.join(str(x) for x in query_embedding)}]"

                # Build the query with optional filters
                query_parts = ["""
                    SELECT
                        kv.id,
                        kv.document_id,
                        kv.chunk_index,
                        kv.chunk_text,
                        kv.page_number,
                        kv.section_title,
                        kv.token_count,
                        kv.metadata,
                        kd.title as document_title,
                        kd.name as document_name,
                        kd.file_type,
                        1 - (kv.embedding_vector <=> CAST(:query_embedding AS vector)) as similarity_score
                    FROM knowledge_vectors kv
                    JOIN knowledge_documents kd ON kv.document_id = kd.id
                    WHERE kv.organization_id = :organization_id
                """]

                params = {
                    "query_embedding": embedding_str,
                    "organization_id": organization_id,
                    "top_k": top_k,
                    "threshold": similarity_threshold,
                }

                if latest_only:
                    query_parts.append("AND kd.is_latest = true")

                if document_ids:
                    query_parts.append("AND kv.document_id = ANY(:document_ids)")
                    params["document_ids"] = document_ids

                query_parts.append("""
                    AND 1 - (kv.embedding_vector <=> CAST(:query_embedding AS vector)) >= :threshold
                    ORDER BY similarity_score DESC
                    LIMIT :top_k
                """)

                query = text("\n".join(query_parts))
                result = await session.execute(query, params)
                rows = result.fetchall()

                return [{
                    "id": str(row.id),
                    "document_id": str(row.document_id),
                    "document_title": row.document_title,
                    "document_name": row.document_name,
                    "file_type": row.file_type,
                    "chunk_index": row.chunk_index,
                    "chunk_text": row.chunk_text,
                    "page_number": row.page_number,
                    "section_title": row.section_title,
                    "token_count": row.token_count,
                    "metadata": row.metadata,
                    "similarity_score": float(row.similarity_score),
                } for row in rows]

            except Exception as e:
                logger.error("Failed to search knowledge vectors", error=str(e))
                return []

    async def delete_knowledge_vectors_by_document(self, document_id: str) -> None:
        """Delete all vectors for a document."""
        async for session in get_db():
            try:
                query = text("""
                    DELETE FROM knowledge_vectors
                    WHERE document_id = :document_id
                """)
                await session.execute(query, {"document_id": document_id})
                await session.commit()
            except Exception as e:
                logger.error("Failed to delete knowledge vectors", error=str(e), document_id=document_id)
