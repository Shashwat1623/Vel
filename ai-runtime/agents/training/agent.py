"""
Training Agent Implementation

The Training agent simulates scenarios for user training purposes,
providing interactive learning experiences and assessment.
"""

from typing import Dict, Any, Optional
from agents.base import BaseAgent, GraphBuilder


class TrainingAgent(BaseAgent):
    """
    Training Agent for scenario simulation.
    
    Workflow:
    1. Present scenario or continue ongoing training
    2. Process user response
    3. Evaluate performance
    4. Provide feedback and next steps
    """
    
    agent_type = "TRAINING"
    
    def __init__(self, config: Optional[Dict[str, Any]] = None):
        super().__init__(config)
        from agents.training.nodes import TrainingNodes
        self.nodes = TrainingNodes(self.config)
    
    def build_graph(self):
        """Build the training simulation workflow graph."""
        builder = GraphBuilder("training_workflow")
        
        # Add nodes
        builder.add_node("check_session", self.nodes.check_session, is_entry=True)
        builder.add_node("present_scenario", self.nodes.present_scenario)
        builder.add_node("evaluate_response", self.nodes.evaluate_response)
        builder.add_node("provide_feedback", self.nodes.provide_feedback)
        builder.add_node("complete_training", self.nodes.complete_training)
        
        # Add edges with routing
        builder.add_conditional_edge(
            "check_session",
            self.nodes.route_after_check,
            {
                "new_scenario": "present_scenario",
                "continue": "evaluate_response",
                "completed": "complete_training",
            }
        )
        
        builder.add_edge("present_scenario", "END")
        
        builder.add_conditional_edge(
            "evaluate_response",
            self.nodes.route_after_evaluation,
            {
                "feedback": "provide_feedback",
                "complete": "complete_training",
            }
        )
        
        builder.add_edge("provide_feedback", "END")
        builder.add_edge("complete_training", "END")
        
        return builder.compile()
    
    def get_system_prompt(self) -> str:
        """Get the training agent system prompt."""
        return self.config.get("system_prompt", TRAINING_SYSTEM_PROMPT)


TRAINING_SYSTEM_PROMPT = """You are a Training Agent that simulates realistic scenarios for learning.

Your responsibilities:
1. Present realistic training scenarios
2. Role-play as various characters (customers, colleagues, etc.)
3. Evaluate user responses and provide constructive feedback
4. Track progress through the training module
5. Encourage and guide learners

Guidelines:
- Stay in character during scenarios
- Provide realistic but not overwhelming challenges
- Give specific, actionable feedback
- Celebrate progress and improvements
- Adapt difficulty based on performance
"""
