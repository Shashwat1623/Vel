"""
Template Agent Nodes

Copy and modify for your new agent type.
"""

from typing import Dict, Any
import structlog

from agents.base.state import AgentState
from core.llm import get_llm

logger = structlog.get_logger()


class TemplateNodes:
    """Node implementations for the template agent."""
    
    def __init__(self, config: Dict[str, Any]):
        self.config = config
        self.llm = get_llm(config.get("llm_model", "claude-sonnet-4-20250514"))
    
    async def process_input(self, state: AgentState) -> AgentState:
        """
        Process the user's input.
        
        Modify this for your agent's needs.
        """
        logger.info("Processing input", agent_id=state["agent_id"])
        
        state["current_node"] = "process_input"
        
        # Add your processing logic here
        state["agent_data"]["processed"] = True
        
        return state
    
    async def generate_response(self, state: AgentState) -> AgentState:
        """
        Generate a response to the user.
        """
        logger.info("Generating response", agent_id=state["agent_id"])
        
        state["current_node"] = "generate_response"
        
        # Add your response generation logic here
        state["response"] = f"Received: {state['user_message']}"
        
        return state
