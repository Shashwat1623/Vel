import asyncio
import structlog
from typing import Dict, Set, List, Any, Coroutine

logger = structlog.get_logger()

class QueryJobManager:
    def __init__(self):
        # ConversationID -> asyncio.Task
        self.active_jobs: Dict[str, asyncio.Task] = {}
        
        # ConversationID -> Set[str] (socket_ids)
        self.subscribers: Dict[str, Set[str]] = {}
        
        # ConversationID -> List[Dict] (event history for replay)
        self.event_buffers: Dict[str, List[Dict[str, Any]]] = {}

    def is_running(self, conversation_id: str) -> bool:
        """Check if a job is currently running for the conversation."""
        return conversation_id in self.active_jobs and not self.active_jobs[conversation_id].done()

    def subscribe(self, conversation_id: str, sid: str):
        """Subscribe a socket ID to a conversation's events."""
        if conversation_id not in self.subscribers:
            self.subscribers[conversation_id] = set()
        self.subscribers[conversation_id].add(sid)
        logger.debug("Subscribed to conversation", conversation_id=conversation_id, sid=sid)

    def unsubscribe(self, conversation_id: str, sid: str):
        """Unsubscribe a socket ID from a conversation."""
        if conversation_id in self.subscribers:
            self.subscribers[conversation_id].discard(sid)
            if not self.subscribers[conversation_id]:
                del self.subscribers[conversation_id]

    def get_events(self, conversation_id: str) -> List[Dict[str, Any]]:
        """Get the buffer of recent events for replay."""
        return self.event_buffers.get(conversation_id, [])

    def add_event(self, conversation_id: str, event: Dict[str, Any]):
        """Add an event to the buffer."""
        if conversation_id not in self.event_buffers:
            self.event_buffers[conversation_id] = []
        self.event_buffers[conversation_id].append(event)
        
        # Optional: Limit buffer size? For now keep all for full replay context.

    def get_subscribers(self, conversation_id: str) -> Set[str]:
        """Get all socket IDs subscribed to a conversation."""
        return self.subscribers.get(conversation_id, set())

    def submit_job(self, conversation_id: str, coro: Coroutine, sid: str):
        """
        Submit a job (coroutine) for execution.
        Cancels existing job for this conversation if any (or assumes single-threading per thread).
        """
        if self.is_running(conversation_id):
            logger.warning("Cancelling existing job for conversation", conversation_id=conversation_id)
            self.active_jobs[conversation_id].cancel()

        # Initialize/Clear buffer for new run? 
        # Usually yes, unless we want to keep history of PREVIOUS run? 
        # For 'query', it's a new run.
        self.event_buffers[conversation_id] = []
        self.subscribe(conversation_id, sid)

        # Create Task
        task = asyncio.create_task(coro)
        self.active_jobs[conversation_id] = task

        # Cleanup callback
        def cleanup(t):
            try:
                # Check for exceptions
                if not t.cancelled():
                    exc = t.exception()
                    if exc:
                         logger.error("Job failed with exception", conversation_id=conversation_id, error=str(exc))
            except Exception as e:
                logger.error("Error in job cleanup", error=str(e))
            finally:
                if conversation_id in self.active_jobs and self.active_jobs[conversation_id] == t:
                    del self.active_jobs[conversation_id]
                # We do NOT clear subscribers/events immediately so user can see result
                # But maybe clear after a timeout? For now, keep in memory.

        task.add_done_callback(cleanup)
        logger.info("Job submitted", conversation_id=conversation_id)


job_manager = QueryJobManager()
