"""
Help Desk Agent Module

Answers questions using RAG and available tools.
"""

from agents.help_desk.agent import HelpDeskAgent
from agents import register_agent

# Register the agent type
register_agent("HELP_DESK")(HelpDeskAgent)

__all__ = ['HelpDeskAgent']
