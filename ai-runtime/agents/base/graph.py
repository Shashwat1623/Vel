"""
Graph Builder Utilities

Helpers for constructing LangGraph workflows.
"""

from typing import Dict, Any, Callable, List, Optional
from langgraph.graph import StateGraph, END
import structlog

from agents.base.state import AgentState

logger = structlog.get_logger()


class GraphBuilder:
    """
    Utility class for building LangGraph workflows.
    
    Provides a fluent API for constructing agent graphs.
    """
    
    def __init__(self, name: str):
        """
        Initialize the graph builder.
        
        Args:
            name: Name of the graph for logging
        """
        self.name = name
        self.graph = StateGraph(AgentState)
        self._entry_point: Optional[str] = None
        self._nodes: List[str] = []
        
    def add_node(
        self,
        name: str,
        func: Callable[[AgentState], AgentState],
        is_entry: bool = False,
    ) -> "GraphBuilder":
        """
        Add a node to the graph.
        
        Args:
            name: Node name
            func: Node function that takes and returns AgentState
            is_entry: Whether this is the entry point
            
        Returns:
            Self for chaining
        """
        self.graph.add_node(name, func)
        self._nodes.append(name)
        
        if is_entry:
            self._entry_point = name
            
        return self
    
    def add_edge(self, from_node: str, to_node: str) -> "GraphBuilder":
        """
        Add a direct edge between nodes.
        
        Args:
            from_node: Source node name
            to_node: Target node name (use "END" for terminal)
            
        Returns:
            Self for chaining
        """
        if to_node == "END":
            self.graph.add_edge(from_node, END)
        else:
            self.graph.add_edge(from_node, to_node)
        return self
    
    def add_conditional_edge(
        self,
        from_node: str,
        condition: Callable[[AgentState], str],
        routes: Dict[str, str],
    ) -> "GraphBuilder":
        """
        Add a conditional edge with routing.
        
        Args:
            from_node: Source node name
            condition: Function that returns the route key
            routes: Dict mapping route keys to target nodes
            
        Returns:
            Self for chaining
        """
        # Convert "END" strings to actual END constant
        route_map = {
            k: END if v == "END" else v
            for k, v in routes.items()
        }
        self.graph.add_conditional_edges(from_node, condition, route_map)
        return self
    
    def set_entry_point(self, node_name: str) -> "GraphBuilder":
        """
        Set the entry point for the graph.
        
        Args:
            node_name: Name of the entry node
            
        Returns:
            Self for chaining
        """
        self._entry_point = node_name
        return self
    
    def compile(self):
        """
        Compile and return the graph.
        
        Returns:
            A compiled LangGraph ready for execution
        """
        if self._entry_point:
            self.graph.set_entry_point(self._entry_point)
        
        logger.info(
            "Compiling graph",
            name=self.name,
            nodes=self._nodes,
            entry_point=self._entry_point,
        )
        
        return self.graph.compile()


def create_simple_graph(
    nodes: List[tuple],
    entry_point: str,
    name: str = "simple_graph",
):
    """
    Create a simple linear graph from a list of nodes.
    
    Args:
        nodes: List of (name, function) tuples
        entry_point: Name of the entry node
        name: Graph name for logging
        
    Returns:
        A compiled LangGraph
    """
    builder = GraphBuilder(name)
    
    for node_name, node_func in nodes:
        builder.add_node(node_name, node_func)
    
    # Add linear edges
    for i in range(len(nodes) - 1):
        builder.add_edge(nodes[i][0], nodes[i + 1][0])
    
    # Add edge to END from last node
    if nodes:
        builder.add_edge(nodes[-1][0], "END")
    
    builder.set_entry_point(entry_point)
    
    return builder.compile()
