"""
Intake Agent Module

Handles initial user requests and directs them to appropriate resources.
"""

from agents.intake.agent import IntakeAgent
from agents import register_agent

# Register the agent type
register_agent("INTAKE")(IntakeAgent)

__all__ = ['IntakeAgent']
