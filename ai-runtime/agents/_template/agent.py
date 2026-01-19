"""
Template Agent Implementation

Copy this file and modify for your new agent type.
"""

from typing import Dict, Any, Optional
from agents.base import BaseAgent, GraphBuilder


class TemplateAgent(BaseAgent):
    """
    Template Agent - Copy and customize for new agent types.
    
    Workflow:
    1. [Define your workflow steps]
    2. [Add more steps as needed]
    """
    
    agent_type = "TEMPLATE"  # Change this to your agent type
    
    def __init__(self, config: Optional[Dict[str, Any]] = None):
        super().__init__(config)
        from agents._template.nodes import TemplateNodes
        self.nodes = TemplateNodes(self.config)
    
    def build_graph(self):
        """Build your agent workflow graph."""
        builder = GraphBuilder("template_workflow")
        
        # Add your nodes
        builder.add_node("process_input", self.nodes.process_input, is_entry=True)
        builder.add_node("generate_response", self.nodes.generate_response)
        
        # Add edges
        builder.add_edge("process_input", "generate_response")
        builder.add_edge("generate_response", "END")
        
        return builder.compile()
    
    def get_system_prompt(self) -> str:
        """Get the agent system prompt."""
        return self.config.get("system_prompt", TEMPLATE_SYSTEM_PROMPT)


TEMPLATE_SYSTEM_PROMPT = """You are a [Type] Agent.

Your responsibilities:
1. [Responsibility 1]
2. [Responsibility 2]
3. [Responsibility 3]

Guidelines:
- [Guideline 1]
- [Guideline 2]
- [Guideline 3]
"""
