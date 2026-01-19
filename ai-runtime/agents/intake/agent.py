"""
Intake Agent Implementation

The Intake agent handles initial user requests, gathers information,
and routes users to appropriate services or specialists.
"""

from typing import Dict, Any, Optional
from agents.base import BaseAgent, GraphBuilder


class IntakeAgent(BaseAgent):
    """
    Intake Agent for initial request handling.
    
    Workflow:
    1. Greet user and understand their need
    2. Gather required information
    3. Classify the request type
    4. Route to appropriate handler or provide direct assistance
    """
    
    agent_type = "INTAKE"
    
    def __init__(self, config: Optional[Dict[str, Any]] = None):
        super().__init__(config)
        from agents.intake.nodes import IntakeNodes
        self.nodes = IntakeNodes(self.config)
    
    def build_graph(self):
        """Build the intake workflow graph."""
        builder = GraphBuilder("intake_workflow")
        
        # Add nodes
        builder.add_node("understand_intent", self.nodes.understand_intent, is_entry=True)
        builder.add_node("gather_info", self.nodes.gather_information)
        builder.add_node("classify_request", self.nodes.classify_request)
        builder.add_node("generate_response", self.nodes.generate_response)
        
        # Add edges with routing
        builder.add_conditional_edge(
            "understand_intent",
            self.nodes.route_after_intent,
            {
                "need_more_info": "gather_info",
                "ready_to_classify": "classify_request",
                "greeting": "generate_response",
            }
        )
        
        builder.add_edge("gather_info", "classify_request")
        builder.add_edge("classify_request", "generate_response")
        builder.add_edge("generate_response", "END")
        
        return builder.compile()
    
    def get_system_prompt(self) -> str:
        """Get the intake agent system prompt."""
        return self.config.get("system_prompt", INTAKE_SYSTEM_PROMPT)


INTAKE_SYSTEM_PROMPT = """You are an Intake Agent, the first point of contact for users.

Your responsibilities:
1. Greet users warmly and professionally
2. Understand what they need help with
3. Gather any necessary information
4. Direct them to the appropriate service or specialist
5. Handle simple queries directly when possible

Guidelines:
- Be friendly but efficient
- Ask clarifying questions when needed
- Summarize the user's request before routing
- If uncertain, ask rather than assume
- Maintain a helpful and patient tone
"""
