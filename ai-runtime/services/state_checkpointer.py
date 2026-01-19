"""
LangGraph State Persistence using PostgreSQL checkpointer.
Enables workflow resumption and state tracking.
"""
import os
from typing import Optional
import structlog

logger = structlog.get_logger()

# Try to import checkpoint, gracefully handle if not available
try:
    from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
    CHECKPOINT_AVAILABLE = True
except ImportError:
    logger.warning("langgraph-checkpoint-postgres not installed, state persistence disabled")
    AsyncPostgresSaver = None
    CHECKPOINT_AVAILABLE = False

from services.config import settings

class StateCheckpointer:
    """Manages LangGraph state persistence"""
    
    def __init__(self):
        self.checkpointer: Optional[AsyncPostgresSaver] = None
        self._cm = None
        
    async def initialize(self):
        """Initialize PostgreSQL checkpointer"""
        if not CHECKPOINT_AVAILABLE:
            logger.warning("Checkpoint module not available, state persistence disabled")
            return
            
        try:
            # Use system DB URL for checkpoints
            # AsyncPostgresSaver.from_conn_string returns an async context manager
            # It expects standard postgresql:// scheme, not sqlalchemy's postgresql+asyncpg://
            url = settings.system_db_url
            if url and "postgresql+asyncpg://" in url:
                url = url.replace("postgresql+asyncpg://", "postgresql://")
                
            self._cm = AsyncPostgresSaver.from_conn_string(url)
            self.checkpointer = await self._cm.__aenter__()
            await self.checkpointer.setup()
            logger.info("LangGraph checkpointer initialized")
        except Exception as e:
            logger.warning("Failed to initialize checkpointer, state persistence disabled", error=str(e))
            self.checkpointer = None
            self._cm = None
    
    async def close(self):
        """Close checkpointer connection"""
        if self._cm:
            await self._cm.__aexit__(None, None, None)
            logger.info("LangGraph checkpointer closed")
    
    def get_checkpointer(self) -> Optional[AsyncPostgresSaver]:
        """Get the checkpointer instance"""
        return self.checkpointer

# Global checkpointer instance
state_checkpointer = StateCheckpointer()
