"""
Training Agent Module

Simulates scenarios for user training purposes.
"""

from agents.training.agent import TrainingAgent
from agents import register_agent

# Register the agent type
register_agent("TRAINING")(TrainingAgent)

__all__ = ['TrainingAgent']
