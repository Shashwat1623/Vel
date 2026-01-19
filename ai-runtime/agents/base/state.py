"""
Agent State Definition

Defines the TypedDict state structure used by all LangGraph agents.
"""

from typing import Dict, Any, List, Optional, TypedDict, Annotated
from datetime import datetime
import operator


class Message(TypedDict):
    """A single message in the conversation."""
    role: str  # 'user', 'assistant', 'system'
    content: str
    timestamp: str


class AgentState(TypedDict, total=False):
    """
    Base state for all agent types.
    
    This state flows through the LangGraph and is modified by each node.
    All fields are optional (total=False) to allow partial updates.
    """
    # Identity
    agent_id: str
    agent_type: str
    session_id: str
    thread_id: Optional[str]
    
    # Conversation
    messages: Annotated[List[Message], operator.add]
    user_message: str
    
    # Context
    context: Dict[str, Any]
    retrieved_documents: List[Dict[str, Any]]
    
    # Processing
    current_node: str
    intent: Optional[str]
    entities: Dict[str, Any]
    
    # Output
    response: str
    streaming_tokens: List[str]
    
    # Metadata
    error: Optional[str]
    start_time: float
    execution_time_ms: int
    
    # Agent-specific data (extensible)
    agent_data: Dict[str, Any]


def create_initial_state(
    agent_id: str,
    agent_type: str,
    session_id: str,
    user_message: str,
    thread_id: Optional[str] = None,
    context: Optional[Dict[str, Any]] = None,
) -> AgentState:
    """
    Create an initial state for agent execution.
    
    Args:
        agent_id: The agent ID
        agent_type: The agent type code
        session_id: The session ID
        user_message: The user's input message
        thread_id: Optional thread ID for conversation continuity
        context: Optional additional context
        
    Returns:
        An initialized AgentState
    """
    import time
    
    return AgentState(
        agent_id=agent_id,
        agent_type=agent_type,
        session_id=session_id,
        thread_id=thread_id,
        messages=[{
            "role": "user",
            "content": user_message,
            "timestamp": datetime.utcnow().isoformat()
        }],
        user_message=user_message,
        context=context or {},
        retrieved_documents=[],
        current_node="start",
        intent=None,
        entities={},
        response="",
        streaming_tokens=[],
        error=None,
        start_time=time.time(),
        execution_time_ms=0,
        agent_data={},
    )
