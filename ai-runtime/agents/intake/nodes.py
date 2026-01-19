"""
Intake Agent Nodes

Node functions for the intake workflow.
"""

from typing import Dict, Any
import structlog

from agents.base.state import AgentState
from core.llm import get_llm

logger = structlog.get_logger()


class IntakeNodes:
    """Node implementations for the intake agent."""
    
    def __init__(self, config: Dict[str, Any]):
        self.config = config
        self.llm = get_llm(config.get("llm_model", "claude-sonnet-4-20250514"))
    
    async def understand_intent(self, state: AgentState) -> AgentState:
        """
        Analyze user message to understand their intent.
        
        Sets state["intent"] and state["entities"].
        """
        logger.info("Understanding intent", agent_id=state["agent_id"])
        
        user_message = state["user_message"]
        
        # Simple intent detection (will be enhanced with LLM)
        message_lower = user_message.lower()
        
        if any(word in message_lower for word in ["hi", "hello", "hey", "good morning", "good afternoon"]):
            state["intent"] = "greeting"
        elif "?" in user_message:
            state["intent"] = "question"
        elif any(word in message_lower for word in ["help", "support", "issue", "problem"]):
            state["intent"] = "support_request"
        else:
            state["intent"] = "general"
        
        state["current_node"] = "understand_intent"
        state["agent_data"]["needs_info"] = False
        
        return state
    
    def route_after_intent(self, state: AgentState) -> str:
        """Route based on understood intent."""
        intent = state.get("intent", "")
        
        if intent == "greeting":
            return "greeting"
        elif state["agent_data"].get("needs_info", False):
            return "need_more_info"
        else:
            return "ready_to_classify"
    
    async def gather_information(self, state: AgentState) -> AgentState:
        """
        Gather additional information from the user.
        
        This node is used when more context is needed.
        """
        logger.info("Gathering information", agent_id=state["agent_id"])
        
        state["current_node"] = "gather_info"
        
        # Generate a follow-up question based on what's missing
        state["response"] = "Could you please provide more details about what you need help with?"
        
        return state
    
    async def classify_request(self, state: AgentState) -> AgentState:
        """
        Classify the request type for routing.
        
        Sets state["agent_data"]["request_type"] and routing information.
        """
        logger.info("Classifying request", agent_id=state["agent_id"])
        
        state["current_node"] = "classify_request"
        
        intent = state.get("intent", "general")
        
        # Map intents to request types
        request_types = {
            "support_request": "technical_support",
            "question": "information_request",
            "general": "general_inquiry",
            "greeting": "social",
        }
        
        state["agent_data"]["request_type"] = request_types.get(intent, "general_inquiry")
        
        return state
    
    async def generate_response(self, state: AgentState) -> AgentState:
        """
        Generate the final response to the user.
        """
        logger.info("Generating response", agent_id=state["agent_id"])
        
        state["current_node"] = "generate_response"
        
        intent = state.get("intent", "")
        request_type = state["agent_data"].get("request_type", "general")
        
        # Generate appropriate response
        if intent == "greeting":
            state["response"] = (
                "Hello! Welcome to our service. I'm here to help you get started. "
                "How can I assist you today?"
            )
        elif request_type == "technical_support":
            state["response"] = (
                f"I understand you need help with a technical issue. "
                f"Let me connect you with our support team. In the meantime, "
                f"could you describe the problem you're experiencing?"
            )
        else:
            state["response"] = (
                f"Thank you for reaching out. I've noted your request. "
                f"How would you like me to help you further?"
            )
        
        return state
