"""
Agents Module

Provides a plugin-based architecture for different agent types.
Each agent type is a self-contained module with its own nodes, prompts, and tools.
"""

from typing import Dict, Any, Optional, Type
from agents.base.agent import BaseAgent

# Agent registry - maps agent type codes to agent classes
_agent_registry: Dict[str, Type[BaseAgent]] = {}


def register_agent(agent_type: str):
    """Decorator to register an agent class."""
    def decorator(cls: Type[BaseAgent]):
        _agent_registry[agent_type.upper()] = cls
        return cls
    return decorator


def get_agent(agent_type: str, config: Optional[Dict[str, Any]] = None) -> BaseAgent:
    """
    Factory function to get an agent instance by type.
    
    Args:
        agent_type: The agent type code (e.g., 'INTAKE', 'HELP_DESK', 'TRAINING')
        config: Optional agent configuration
        
    Returns:
        An instance of the appropriate agent class
        
    Raises:
        ValueError: If agent type is not registered
    """
    agent_type = agent_type.upper()
    
    if agent_type not in _agent_registry:
        # Lazy import to register agents
        _import_agents()
    
    if agent_type not in _agent_registry:
        raise ValueError(f"Unknown agent type: {agent_type}. Available: {list(_agent_registry.keys())}")
    
    return _agent_registry[agent_type](config)


def list_agent_types() -> list:
    """List all registered agent types."""
    _import_agents()
    return list(_agent_registry.keys())


def _import_agents():
    """Import all agent modules to trigger registration."""
    try:
        from agents import intake
        from agents import help_desk
        from agents import training
    except ImportError as e:
        import structlog
        structlog.get_logger().warning("Failed to import agent modules", error=str(e))
