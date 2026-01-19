"""
LLM Provider Module

Provides unified access to different LLM providers (Claude, OpenAI, etc.)
"""

from typing import Dict, Any, Optional, List
from abc import ABC, abstractmethod
import structlog
import os

logger = structlog.get_logger()


class LLMProvider(ABC):
    """Abstract base class for LLM providers."""
    
    @abstractmethod
    async def generate(
        self,
        messages: List[Dict[str, str]],
        **kwargs
    ) -> str:
        """Generate a response from the LLM."""
        pass
    
    @abstractmethod
    async def stream(
        self,
        messages: List[Dict[str, str]],
        **kwargs
    ):
        """Stream a response from the LLM."""
        pass


class ClaudeLLM(LLMProvider):
    """Claude (Anthropic) LLM provider via AWS Bedrock."""
    
    def __init__(self, model: str = "claude-sonnet-4-20250514"):
        self.model = model
        self.client = None
        self._init_client()
    
    def _init_client(self):
        """Initialize the Bedrock client."""
        try:
            from langchain_aws import ChatBedrock
            
            self.client = ChatBedrock(
                model_id=f"anthropic.{self.model}",
                region_name=os.getenv("AWS_REGION", "us-east-1"),
                model_kwargs={
                    "temperature": 0.7,
                    "max_tokens": 4096,
                },
            )
            logger.info("Claude LLM initialized", model=self.model)
        except Exception as e:
            logger.warning("Failed to init Claude client", error=str(e))
            self.client = None
    
    async def generate(
        self,
        messages: List[Dict[str, str]],
        **kwargs
    ) -> str:
        """Generate a response using Claude."""
        if not self.client:
            return "LLM not available"
        
        try:
            from langchain_core.messages import HumanMessage, SystemMessage, AIMessage
            
            lc_messages = []
            for msg in messages:
                if msg["role"] == "system":
                    lc_messages.append(SystemMessage(content=msg["content"]))
                elif msg["role"] == "user":
                    lc_messages.append(HumanMessage(content=msg["content"]))
                elif msg["role"] == "assistant":
                    lc_messages.append(AIMessage(content=msg["content"]))
            
            response = await self.client.ainvoke(lc_messages)
            return response.content
        except Exception as e:
            logger.error("LLM generation failed", error=str(e))
            return f"Error: {str(e)}"
    
    async def stream(
        self,
        messages: List[Dict[str, str]],
        **kwargs
    ):
        """Stream a response using Claude."""
        if not self.client:
            yield "LLM not available"
            return
        
        try:
            from langchain_core.messages import HumanMessage, SystemMessage
            
            lc_messages = []
            for msg in messages:
                if msg["role"] == "system":
                    lc_messages.append(SystemMessage(content=msg["content"]))
                elif msg["role"] == "user":
                    lc_messages.append(HumanMessage(content=msg["content"]))
            
            async for chunk in self.client.astream(lc_messages):
                if hasattr(chunk, 'content'):
                    yield chunk.content
        except Exception as e:
            logger.error("LLM streaming failed", error=str(e))
            yield f"Error: {str(e)}"


class MockLLM(LLMProvider):
    """Mock LLM for testing and development."""
    
    def __init__(self, model: str = "mock"):
        self.model = model
    
    async def generate(
        self,
        messages: List[Dict[str, str]],
        **kwargs
    ) -> str:
        """Return a mock response."""
        user_message = messages[-1]["content"] if messages else ""
        return f"[Mock Response to: {user_message[:50]}...]"
    
    async def stream(
        self,
        messages: List[Dict[str, str]],
        **kwargs
    ):
        """Stream a mock response."""
        response = await self.generate(messages, **kwargs)
        for word in response.split():
            yield word + " "


# LLM instance cache
_llm_cache: Dict[str, LLMProvider] = {}


def get_llm(model: str = "claude-sonnet-4-20250514") -> LLMProvider:
    """
    Get an LLM provider instance.
    
    Args:
        model: Model identifier
        
    Returns:
        An LLM provider instance
    """
    global _llm_cache
    
    if model not in _llm_cache:
        if "claude" in model.lower():
            _llm_cache[model] = ClaudeLLM(model)
        elif model == "mock":
            _llm_cache[model] = MockLLM(model)
        else:
            # Default to Claude
            _llm_cache[model] = ClaudeLLM(model)
    
    return _llm_cache[model]
