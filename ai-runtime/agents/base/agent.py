"""
Base Agent Class

Abstract base class that all agent types must inherit from.
"""

from abc import ABC, abstractmethod
from typing import Dict, Any, Optional, AsyncGenerator
import structlog

from agents.base.state import AgentState, create_initial_state


class BaseAgent(ABC):
    """
    Abstract base class for all agent implementations.
    
    Each agent type (INTAKE, HELP_DESK, TRAINING) inherits from this class
    and implements its own LangGraph workflow.
    """
    
    # Class-level agent type identifier
    agent_type: str = "BASE"
    
    def __init__(self, config: Optional[Dict[str, Any]] = None):
        """
        Initialize the agent.
        
        Args:
            config: Optional agent configuration from database
        """
        self.config = config or {}
        self.logger = structlog.get_logger().bind(agent_type=self.agent_type)
        self._graph = None
        
    @abstractmethod
    def build_graph(self):
        """
        Build the LangGraph workflow for this agent type.
        
        Returns:
            A compiled LangGraph
        """
        raise NotImplementedError("Subclasses must implement build_graph")
    
    @property
    def graph(self):
        """Lazy-load and cache the compiled graph."""
        if self._graph is None:
            self._graph = self.build_graph()
        return self._graph
    
    async def run(
        self,
        agent_id: str,
        session_id: str,
        user_message: str,
        thread_id: Optional[str] = None,
        context: Optional[Dict[str, Any]] = None,
    ) -> AgentState:
        """
        Run the agent workflow to completion.
        
        Args:
            agent_id: The agent ID
            session_id: The session ID
            user_message: The user's input
            thread_id: Optional thread ID
            context: Optional additional context
            
        Returns:
            The final agent state
        """
        self.logger.info(
            "Running agent",
            agent_id=agent_id,
            session_id=session_id,
        )
        
        # Create initial state
        state = create_initial_state(
            agent_id=agent_id,
            agent_type=self.agent_type,
            session_id=session_id,
            user_message=user_message,
            thread_id=thread_id,
            context=context,
        )
        
        # Run the graph
        try:
            final_state = await self.graph.ainvoke(state)
            return final_state
        except Exception as e:
            self.logger.error("Agent execution failed", error=str(e))
            state["error"] = str(e)
            state["response"] = "I apologize, but I encountered an error processing your request."
            return state
    
    async def stream(
        self,
        agent_id: str,
        session_id: str,
        user_message: str,
        thread_id: Optional[str] = None,
        context: Optional[Dict[str, Any]] = None,
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """
        Stream the agent workflow execution.
        
        Yields events as the agent processes the request.
        
        Args:
            agent_id: The agent ID
            session_id: The session ID  
            user_message: The user's input
            thread_id: Optional thread ID
            context: Optional additional context
            
        Yields:
            Event dictionaries with type and data
        """
        self.logger.info(
            "Streaming agent",
            agent_id=agent_id,
            session_id=session_id,
        )
        
        state = create_initial_state(
            agent_id=agent_id,
            agent_type=self.agent_type,
            session_id=session_id,
            user_message=user_message,
            thread_id=thread_id,
            context=context,
        )
        
        try:
            async for event in self.graph.astream(state):
                yield {
                    "type": "node_update",
                    "node": list(event.keys())[0] if event else "unknown",
                    "data": event,
                }
        except Exception as e:
            self.logger.error("Agent streaming failed", error=str(e))
            yield {
                "type": "error",
                "error": str(e),
            }
    
    def get_system_prompt(self) -> str:
        """
        Get the system prompt for this agent.
        
        Override in subclasses for agent-specific prompts.
        """
        return self.config.get("system_prompt", "You are a helpful AI assistant.")
