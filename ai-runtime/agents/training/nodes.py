"""
Training Agent Nodes

Node functions for the training simulation workflow.
"""

from typing import Dict, Any, List
import structlog

from agents.base.state import AgentState
from core.llm import get_llm

logger = structlog.get_logger()


class TrainingNodes:
    """Node implementations for the training agent."""
    
    def __init__(self, config: Dict[str, Any]):
        self.config = config
        self.llm = get_llm(config.get("llm_model", "claude-sonnet-4-20250514"))
    
    async def check_session(self, state: AgentState) -> AgentState:
        """
        Check the training session state.
        
        Determines if this is a new session, continuing, or completed.
        """
        logger.info("Checking training session", agent_id=state["agent_id"])
        
        state["current_node"] = "check_session"
        
        # Check context for existing training session
        context = state.get("context", {})
        training_state = context.get("training_state", {})
        
        if not training_state:
            state["agent_data"]["session_status"] = "new"
            state["agent_data"]["current_scenario"] = 0
        elif training_state.get("completed", False):
            state["agent_data"]["session_status"] = "completed"
        else:
            state["agent_data"]["session_status"] = "continue"
            state["agent_data"]["current_scenario"] = training_state.get("current_scenario", 0)
        
        return state
    
    def route_after_check(self, state: AgentState) -> str:
        """Route based on session status."""
        status = state["agent_data"].get("session_status", "new")
        
        if status == "new":
            return "new_scenario"
        elif status == "completed":
            return "completed"
        else:
            return "continue"
    
    async def present_scenario(self, state: AgentState) -> AgentState:
        """
        Present a training scenario to the user.
        """
        logger.info("Presenting scenario", agent_id=state["agent_id"])
        
        state["current_node"] = "present_scenario"
        
        scenario_index = state["agent_data"].get("current_scenario", 0)
        
        # Get scenario from config or use default
        scenarios = self.config.get("scenarios", DEFAULT_SCENARIOS)
        
        if scenario_index < len(scenarios):
            scenario = scenarios[scenario_index]
            state["response"] = (
                f"**Training Scenario {scenario_index + 1}**\n\n"
                f"{scenario['description']}\n\n"
                f"**Your role:** {scenario.get('user_role', 'You')}\n"
                f"**Situation:** {scenario['situation']}\n\n"
                f"How would you respond?"
            )
            state["agent_data"]["active_scenario"] = scenario
        else:
            state["response"] = "All scenarios have been completed! Great job!"
            state["agent_data"]["session_status"] = "completed"
        
        return state
    
    async def evaluate_response(self, state: AgentState) -> AgentState:
        """
        Evaluate the user's response to the scenario.
        """
        logger.info("Evaluating response", agent_id=state["agent_id"])
        
        state["current_node"] = "evaluate_response"
        
        user_response = state["user_message"]
        scenario = state["agent_data"].get("active_scenario", {})
        
        # Simple evaluation (would use LLM in production)
        evaluation = {
            "score": 75,  # Placeholder
            "strengths": ["Clear communication"],
            "improvements": ["Could be more empathetic"],
            "passed": True,
        }
        
        state["agent_data"]["evaluation"] = evaluation
        state["agent_data"]["needs_feedback"] = True
        
        return state
    
    def route_after_evaluation(self, state: AgentState) -> str:
        """Route based on evaluation results."""
        if state["agent_data"].get("needs_feedback", True):
            return "feedback"
        return "complete"
    
    async def provide_feedback(self, state: AgentState) -> AgentState:
        """
        Provide feedback on the user's response.
        """
        logger.info("Providing feedback", agent_id=state["agent_id"])
        
        state["current_node"] = "provide_feedback"
        
        evaluation = state["agent_data"].get("evaluation", {})
        
        strengths = evaluation.get("strengths", [])
        improvements = evaluation.get("improvements", [])
        score = evaluation.get("score", 0)
        
        feedback_parts = [f"**Score: {score}/100**\n"]
        
        if strengths:
            feedback_parts.append("✅ **Strengths:**")
            for s in strengths:
                feedback_parts.append(f"  - {s}")
        
        if improvements:
            feedback_parts.append("\n💡 **Areas for improvement:**")
            for i in improvements:
                feedback_parts.append(f"  - {i}")
        
        feedback_parts.append("\nWould you like to try another scenario or review this one?")
        
        state["response"] = "\n".join(feedback_parts)
        
        return state
    
    async def complete_training(self, state: AgentState) -> AgentState:
        """
        Complete the training session.
        """
        logger.info("Completing training", agent_id=state["agent_id"])
        
        state["current_node"] = "complete_training"
        
        state["response"] = (
            "🎓 **Training Complete!**\n\n"
            "Congratulations on completing this training module. "
            "Your responses have been recorded for review.\n\n"
            "Would you like to:\n"
            "1. Start a new training module\n"
            "2. Review your performance\n"
            "3. Exit training"
        )
        
        return state


DEFAULT_SCENARIOS = [
    {
        "id": "scenario_1",
        "title": "Customer Complaint",
        "description": "A customer is upset about a delayed shipment and wants a refund.",
        "user_role": "Customer Service Representative",
        "situation": "The customer calls and says: 'I ordered this item two weeks ago and it still hasn't arrived! This is unacceptable. I want my money back now!'",
        "expected_behaviors": ["acknowledge frustration", "apologize", "offer solution"],
    },
    {
        "id": "scenario_2",
        "title": "Technical Support",
        "description": "A user is having trouble logging into their account.",
        "user_role": "Technical Support Agent",
        "situation": "The user says: 'I keep getting an error message when I try to log in. I've tried resetting my password three times already!'",
        "expected_behaviors": ["ask clarifying questions", "troubleshoot systematically", "stay patient"],
    },
]
