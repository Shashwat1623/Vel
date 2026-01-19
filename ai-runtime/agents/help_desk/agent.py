"""
Help Desk Agent Implementation

The Help Desk agent answers questions using RAG (Retrieval Augmented Generation)
and available tools to provide accurate, helpful responses.
"""

from typing import Dict, Any, Optional
from agents.base import BaseAgent, GraphBuilder


class HelpDeskAgent(BaseAgent):
    """
    Help Desk Agent for answering questions.
    
    Workflow:
    1. Analyze the user's question
    2. Search knowledge base for relevant information
    3. Generate contextual response using retrieved documents
    4. Provide sources and offer follow-up assistance
    """
    
    agent_type = "HELP_DESK"
    
    def __init__(self, config: Optional[Dict[str, Any]] = None):
        super().__init__(config)
        from agents.help_desk.nodes import HelpDeskNodes
        self.nodes = HelpDeskNodes(self.config)
    
    def build_graph(self):
        """Build the help desk RAG workflow graph."""
        builder = GraphBuilder("help_desk_workflow")
        
        # Add nodes
        builder.add_node("analyze_query", self.nodes.analyze_query, is_entry=True)
        builder.add_node("retrieve_documents", self.nodes.retrieve_documents)
        builder.add_node("generate_response", self.nodes.generate_response)
        builder.add_node("handle_no_results", self.nodes.handle_no_results)
        
        # Add edges with routing
        builder.add_conditional_edge(
            "analyze_query",
            self.nodes.route_after_analysis,
            {
                "search": "retrieve_documents",
                "direct_response": "generate_response",
            }
        )
        
        builder.add_conditional_edge(
            "retrieve_documents",
            self.nodes.route_after_retrieval,
            {
                "found": "generate_response",
                "not_found": "handle_no_results",
            }
        )
        
        builder.add_edge("generate_response", "END")
        builder.add_edge("handle_no_results", "END")
        
        return builder.compile()
    
    def get_system_prompt(self) -> str:
        """Get the help desk agent system prompt."""
        return self.config.get("system_prompt", HELP_DESK_SYSTEM_PROMPT)


HELP_DESK_SYSTEM_PROMPT = """You are a Help Desk Agent powered by a knowledge base.

Your responsibilities:
1. Understand the user's question fully
2. Search the knowledge base for relevant information
3. Provide accurate, helpful answers based on retrieved documents
4. Cite sources when available
5. Admit when you don't have enough information

Guidelines:
- Be accurate and don't make up information
- Provide clear, well-structured answers
- Reference specific documents when citing information
- Offer to clarify or provide more detail if needed
- If the answer isn't in the knowledge base, be honest about it
"""
