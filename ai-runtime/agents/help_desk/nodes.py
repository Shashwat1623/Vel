"""
Help Desk Agent Nodes

Node functions for the help desk RAG workflow.
"""

from typing import Dict, Any, List
import structlog

from agents.base.state import AgentState
from core.llm import get_llm

logger = structlog.get_logger()


class HelpDeskNodes:
    """Node implementations for the help desk agent."""
    
    def __init__(self, config: Dict[str, Any]):
        self.config = config
        self.llm = get_llm(config.get("llm_model", "claude-sonnet-4-20250514"))
        self.top_k = config.get("top_k", 5)
        self.similarity_threshold = config.get("similarity_threshold", 0.7)
    
    async def analyze_query(self, state: AgentState) -> AgentState:
        """
        Analyze the user's query to determine the best approach.
        
        Sets state["agent_data"]["query_type"] and search keywords.
        """
        logger.info("Analyzing query", agent_id=state["agent_id"])
        
        user_message = state["user_message"]
        state["current_node"] = "analyze_query"
        
        # Determine if this needs knowledge base search
        message_lower = user_message.lower()
        
        # Simple greetings don't need RAG
        if any(word in message_lower for word in ["hi", "hello", "hey"]) and len(user_message.split()) < 5:
            state["agent_data"]["query_type"] = "greeting"
            state["agent_data"]["needs_search"] = False
        else:
            state["agent_data"]["query_type"] = "question"
            state["agent_data"]["needs_search"] = True
            state["agent_data"]["search_query"] = user_message
        
        return state
    
    def route_after_analysis(self, state: AgentState) -> str:
        """Route based on query analysis."""
        if state["agent_data"].get("needs_search", True):
            return "search"
        return "direct_response"
    
    async def retrieve_documents(self, state: AgentState) -> AgentState:
        """
        Retrieve relevant documents from the knowledge base.
        
        Uses vector similarity search to find relevant content.
        """
        logger.info("Retrieving documents", agent_id=state["agent_id"])
        
        state["current_node"] = "retrieve_documents"
        
        search_query = state["agent_data"].get("search_query", state["user_message"])
        
        # TODO: Integrate with actual vector search
        # For now, simulate document retrieval
        try:
            from core.rag import retrieve_documents
            documents = await retrieve_documents(
                query=search_query,
                agent_id=state["agent_id"],
                top_k=self.top_k,
            )
            state["retrieved_documents"] = documents
        except ImportError:
            # Fallback if core.rag not yet implemented
            logger.warning("RAG module not available, using placeholder")
            state["retrieved_documents"] = []
        
        state["agent_data"]["documents_found"] = len(state["retrieved_documents"]) > 0
        
        return state
    
    def route_after_retrieval(self, state: AgentState) -> str:
        """Route based on retrieval results."""
        if state["agent_data"].get("documents_found", False):
            return "found"
        return "not_found"
    
    async def generate_response(self, state: AgentState) -> AgentState:
        """
        Generate a response using retrieved documents and LLM.
        """
        logger.info("Generating response", agent_id=state["agent_id"])
        
        state["current_node"] = "generate_response"
        
        query_type = state["agent_data"].get("query_type", "question")
        
        if query_type == "greeting":
            state["response"] = "Hello! I'm here to help answer your questions. What would you like to know?"
        else:
            documents = state.get("retrieved_documents", [])
            
            if documents:
                # Format context from documents
                context = self._format_documents(documents)
                
                # TODO: Use LLM to generate response with context
                state["response"] = (
                    f"Based on the available information:\n\n"
                    f"{context}\n\n"
                    f"Is there anything specific you'd like me to clarify?"
                )
            else:
                state["response"] = (
                    "I understand your question. Let me provide what information I have..."
                )
        
        return state
    
    async def handle_no_results(self, state: AgentState) -> AgentState:
        """
        Handle cases where no relevant documents are found.
        """
        logger.info("No results found", agent_id=state["agent_id"])
        
        state["current_node"] = "handle_no_results"
        
        state["response"] = (
            "I couldn't find specific information about that in my knowledge base. "
            "Could you try rephrasing your question, or would you like me to "
            "connect you with a human specialist who might be able to help?"
        )
        
        return state
    
    def _format_documents(self, documents: List[Dict[str, Any]]) -> str:
        """Format retrieved documents for context."""
        if not documents:
            return "No relevant documents found."
        
        formatted = []
        for i, doc in enumerate(documents[:3], 1):
            title = doc.get("title", f"Document {i}")
            content = doc.get("content", doc.get("text", ""))[:500]
            formatted.append(f"**{title}**\n{content}")
        
        return "\n\n".join(formatted)
