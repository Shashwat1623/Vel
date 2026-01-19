"""
Template Agent Tools

Copy and modify for your new agent type.
"""

from typing import Dict, Any
import structlog

logger = structlog.get_logger()


async def example_tool(param: str) -> Dict[str, Any]:
    """
    Example tool - replace with your agent's tools.
    
    Args:
        param: Example parameter
        
    Returns:
        Tool result
    """
    logger.info("Example tool called", param=param)
    
    return {
        "status": "success",
        "result": param,
    }


TEMPLATE_TOOLS = [
    {
        "name": "example_tool",
        "description": "Example tool - replace with your tools",
        "function": example_tool,
    },
]
