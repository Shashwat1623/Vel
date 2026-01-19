import socketio
import structlog
from typing import Dict, Any
import asyncio
import uuid

from agents import get_agent, list_agent_types
from services.system_db import SystemDBService

logger = structlog.get_logger()

sio = socketio.AsyncServer(
    async_mode='asgi',
    cors_allowed_origins='*',
    logger=False,
    engineio_logger=False
)

active_sessions: Dict[str, Dict[str, Any]] = {}
system_db = SystemDBService()
# graph_builder and executor are no longer global; agents are instantiated per request/session type


from services.auth import auth_service

from services.auth import auth_service
from services.query_job_manager import job_manager

@sio.event
async def connect(sid, environ, auth):
    logger.info("Client connecting", sid=sid)
    
    token = None
    if auth:
        token = auth.get('token')
    
    # Also check query params if not in auth dict
    if not token:
        print(environ)
        query_string = environ.get('QUERY_STRING', '')
        logger.info("QUERY String###### "+query_string)
        # Simple parsing, ideally use urllib.parse
        for param in query_string.split('&'):
            if param.startswith('token='):
                token = param.split('=')[1]
                break
    logger.info("Token###### "+token)
    if not token:
        logger.warning("Connection rejected: No token provided", sid=sid)
        return False  # Reject connection
        
    try:
        payload = auth_service.verify_token(token)
        sub = payload.get("sub") or payload.get("id")
        role = payload.get("role", "viewer")

        # Extract API key info from JWT payload
        # For API key tokens, 'sub' is the API Key ID.
        # For regular users, 'sub' is the User ID.
        if role == "api_key":
            user_id = None
            api_key_id = sub
        else:
            user_id = sub
            api_key_id = payload.get("apiKeyId")

        api_key_name = payload.get("apiKeyName")
        agent_id = payload.get("agentId")
        organization_id = payload.get("organizationId")

        logger.info("Extracted payload for WebSocket", 
                    sub=payload.get("sub"), 
                    role=role, 
                    agent_id=agent_id, 
                    api_key_id=api_key_id,
                    organization_id=organization_id)

        # Save to ONLY sio.session to avoid sync issues.
        # But we can keep active_sessions for easy access if needed, but must sync.
        # Ideally we just use sio.session.

        async with sio.session(sid) as session:
            session['user_id'] = user_id
            session['role'] = role
            session['email'] = payload.get("email")
            session['session_id'] = str(uuid.uuid4())
            session['context'] = []
            session['api_key_id'] = api_key_id
            session['api_key_name'] = api_key_name
            session['agent_id'] = agent_id
            session['organization_id'] = organization_id

        active_sessions[sid] = {
            "agent_id": agent_id,
            "organization_id": organization_id,
            "context": [],
            "session_id": str(uuid.uuid4()),
            "user": {
                "id": user_id,
                "role": role,
                "email": payload.get("email")
            },
            "api_key_id": api_key_id,
            "api_key_name": api_key_name
        }
        logger.info("Client connected and authenticated", sid=sid, user_id=user_id, api_key_id=api_key_id, agent_id=agent_id)
        await sio.emit('connected', {'sid': sid}, room=sid)
        
    except Exception as e:
        logger.warning("Connection rejected: Invalid token", sid=sid, error=str(e))
        return False


@sio.event
async def disconnect(sid):
    logger.info("Client disconnected", sid=sid)
    if sid in active_sessions:
        del active_sessions[sid]


@sio.event
async def set_agent(sid, data):
    agent_id = data.get('agent_id')
    if not agent_id:
        await sio.emit('error', {'message': 'agent_id is required'}, room=sid)
        return
    
    try:
        config = await system_db.get_agent_config(agent_id)
        
        async with sio.session(sid) as session:
            session['agent_id'] = agent_id
            session['config'] = config
            
        active_sessions[sid]['agent_id'] = agent_id
        active_sessions[sid]['config'] = config
        
        await sio.emit('agent_set', {'agent_id': agent_id, 'name': config.get('name')}, room=sid)
        logger.info("Agent set for session", sid=sid, agent_id=agent_id)
    except Exception as e:
        logger.error("Failed to set agent", sid=sid, agent_id=agent_id, error=str(e))
        await sio.emit('error', {'message': f'Failed to set agent: {str(e)}'}, room=sid)


@sio.event
async def set_conversation(sid, data):
    conversation_id = data.get('conversation_id')
    
    # Allow clearing conversation if explicitly set to None
    if conversation_id is None:
        async with sio.session(sid) as session:
            session['conversation_id'] = None
        if sid in active_sessions:
            active_sessions[sid]['conversation_id'] = None
        await sio.emit('conversation_set', {'id': None, 'history': []}, room=sid)
        logger.info("Conversation cleared", sid=sid)
        return

    try:
        # Update session
        async with sio.session(sid) as session:
            session['conversation_id'] = conversation_id
            
        if sid in active_sessions:
            active_sessions[sid]['conversation_id'] = conversation_id
            
        await sio.emit('conversation_set', {
            'id': conversation_id
        }, room=sid)
        logger.info("Conversation set", sid=sid, conversation_id=conversation_id)

        # Check for active job and subscribe
        if job_manager.is_running(conversation_id):
            logger.info("Found active job for conversation, subscribing", conversation_id=conversation_id, sid=sid)
            job_manager.subscribe(conversation_id, sid)
            
            # Replay recent events
            events = job_manager.get_events(conversation_id)
            for event in events:
                await sio.emit(event['event'], event['data'], room=sid)
                
    except Exception as e:
        logger.error("Failed to set conversation", sid=sid, error=str(e))
        await sio.emit('error', {'message': str(e)}, room=sid)


@sio.event
async def new_conversation(sid, data):
    try:
        # Get agent_id/user_id from sio.session ideally, but active_sessions is simpler for read outside async with
        # Let's rely on sio.session for truth for consistency
        async with sio.session(sid) as session:
            agent_id = session.get('agent_id')
            user_id = session.get('user_id')
        
        if not agent_id:
             await sio.emit('error', {'message': 'Agent not set'}, room=sid)
             return

        conv = await system_db.create_conversation(agent_id, user_id, api_key_id=session.get('api_key_id'), title="New Conversation")
        
        async with sio.session(sid) as session:
            session['conversation_id'] = conv['id']
        
        if sid in active_sessions:
            active_sessions[sid]['conversation_id'] = conv['id']
            # Clear context in memory if we were caching it (we are strictly DB now)
            
        await sio.emit('conversation_created', conv, room=sid)
        logger.info("New conversation created", sid=sid, conversation_id=conv['id'])
    except Exception as e:
        logger.error("Failed to create conversation", sid=sid, error=str(e))
        await sio.emit('error', {'message': str(e)}, room=sid)


@sio.event
async def query(sid, data):
    session = active_sessions.get(sid)
    if not session:
        await sio.emit('error', {'message': 'Session not found'}, room=sid)
        return
    
    agent_id = session.get('agent_id')
    if not agent_id:
        await sio.emit('error', {'message': 'No agent selected. Call set_agent first.'}, room=sid)
        return
    
    user_message = data.get('message', '').strip()
    message_id = str(uuid.uuid4())
    
    if not user_message:
        await sio.emit('error', {'message': 'Message is required'}, room=sid)
        return

    try:
        logger.info("Starting query processing", sid=sid, message_id=message_id)

        async with sio.session(sid) as session_scope:
            agent_id = session_scope.get('agent_id')
            conversation_id = session_scope.get('conversation_id')
            user_id = session_scope.get('user_id')
            api_key_id = session_scope.get('api_key_id')
            api_key_name = session_scope.get('api_key_name')
            organization_id = session_scope.get('organization_id')
            agent_config = session_scope.get('config')
            
            # If no conversation selected, create one implicitly
            is_new_conversation = False
            if not conversation_id:
                logger.info("Creating implicit conversation", sid=sid)
                conv = await system_db.create_conversation(agent_id, user_id, api_key_id=api_key_id, title=user_message[:50])
                conversation_id = conv['id']
                session_scope['conversation_id'] = conversation_id
                await sio.emit('conversation_created', conv, room=sid)
                is_new_conversation = True

            # Get thread_id
            thread_id = data.get('thread_id')
            if not thread_id:
                thread_id = f"thread_{uuid.uuid4().hex[:16]}"
            
            # Save User Message
            await system_db.add_message(conversation_id, 'user', user_message, thread_id=thread_id)
            await sio.emit('query_started', {'message_id': message_id}, room=sid)

        # Submit job to manager
        async def job_coroutine():
            async def broadcast(event_name, data):
                job_manager.add_event(conversation_id, {"event": event_name, "data": data})
                subscribers = job_manager.get_subscribers(conversation_id)
                if subscribers:
                    await asyncio.gather(*[sio.emit(event_name, data, room=sub_sid) for sub_sid in subscribers])

            try:
                # 1. Determine Agent Type from Config (Tags)
                # Convention: Look for tag starting with "type:"
                agent_type = "BASE" # Default/Fallback
                if agent_config and agent_config.get("tags"):
                    for tag in agent_config["tags"]:
                        if tag.startswith("type:"):
                            agent_type = tag.split(":", 1)[1].upper()
                            break
                
                # If no type tag found, maybe try to infer or default to INTAKE for now?
                # Or if we have a default "ROUTER" agent?
                # Let's log if we default.
                if agent_type == "BASE":
                     logger.warning("No agent type tag found (e.g. type:intake), defaulting to BASE", agent_id=agent_id)
                
                logger.info("Initializing agent execution", agent_type=agent_type, agent_id=agent_id)

                # 2. Instantiate Agent
                try:
                    agent = get_agent(agent_type, agent_config)
                except ValueError as e:
                     await broadcast('query_error', {
                        'message_id': message_id,
                        'conversation_id': conversation_id,
                        'error': f'Configuration Error: {str(e)}',
                        'details': 'Agent type not registered.'
                    })
                     return

                # 3. Stream Execution
                # We map the new agent events to the expected frontend events
                
                # Context data for the agent
                context = {
                    "api_key_id": api_key_id, 
                    "api_key_name": api_key_name, 
                    "user_id": user_id,
                    "organization_id": organization_id,
                    "thread_id": thread_id
                }

                response_text = ""
                final_metadata = {}

                async for event in agent.stream(
                    agent_id=agent_id,
                    session_id=session.get('session_id', str(uuid.uuid4())),
                    user_message=user_message,
                    thread_id=thread_id,
                    context=context
                ):
                    event_type = event.get("type")
                    
                    if event_type == "node_update":
                        node_name = event.get("node")
                        data_update = event.get("data", {})
                        
                        # Map to 'thinking' event
                        await broadcast('thinking', {
                            'message_id': message_id,
                            'conversation_id': conversation_id,
                            'stage': node_name,
                            'message': f"Processing step: {node_name}..."
                        })
                        
                        # Check for specific updates to broadcast immediately
                        # e.g., if SQL was generated
                        if node_name == "generate_sql" and "generated_sql" in data_update: # Hypothetical check based on node logic
                             pass # New agents might handle this differently, or we inspect 'data_update' deeply
                        
                        # Ideally, the agent yields specific meaningful events if needed, 
                        # or we inspect the state update. 
                        # For now, we trust the final result, but if we want 'sql_generated' event:
                        curr_state = data_update.get(node_name, {}) # LangGraph usually returns {node: state_update}
                        if isinstance(curr_state, dict) and curr_state.get('generated_sql'):
                             await broadcast('sql_generated', {
                                'message_id': message_id,
                                'sql': curr_state['generated_sql'],
                                'dialect': 'postgresql'
                            })

                    elif event_type == "error":
                        error_msg = event.get("error")
                        await broadcast('query_error', {
                            'message_id': message_id,
                            'conversation_id': conversation_id,
                            'error': 'Processing failed',
                            'details': error_msg
                        })
                        return # Stop processing

                # 4. Final Result Handling (Post-Stream)
                # Since stream yields updates, we might not have the FULL final state here unless we capture it.
                # But BaseAgent.run returns full state, stream yields chunks.
                # Let's just run it fully for now if we want the final state easily, 
                # OR we just rely on the last state update from the stream.
                
                # Actually, strictly streaming is better for UX, but for 'query_complete', we need the final text.
                # Let's re-run or rely on the fact that we can't easily get final state from generic stream 
                # without accumulating.
                # Alternative: Use agent.run() if we don't strictly need intermediate node updates for MVP,
                # BUT we do want 'thinking' bubbles. 
                
                # Let's accumulate state from updates
                # OR just call run() if stream is too complex for this migration step? 
                # No, let's try to do it right.
                
                # Simplified approach for migration: Run it to get final result, 
                # but maybe use a custom callback/listener if supported? 
                # LangGraph 'stream' yields state snapshots. The last one is the final state.
                
                final_state = None
                # Re-running stream loop to capture final state
                async for event in agent.stream(
                    agent_id=agent_id,
                    session_id=session.get('session_id', str(uuid.uuid4())),
                    user_message=user_message,
                    thread_id=thread_id,
                    context=context
                ):
                     if event.get("type") == "node_update":
                         # The 'data' in node_update from our BaseAgent.stream wrapper 
                         # is actually the chunk output from graph.astream, which is user-defined.
                         # Usually {node_name: {key: val...}}
                         data = event.get("data", {})
                         node_name = event.get("node")
                         
                         await broadcast('thinking', {
                            'message_id': message_id,
                            'conversation_id': conversation_id,
                            'stage': node_name,
                            'message': f"Finished {node_name}"
                        })
                         
                         # Heuristic to capture "final" state bits as they pass by
                         # This is imperfect but works if nodes return their specific updates
                         state_update = data.get(node_name, {})
                         if not final_state: final_state = {}
                         final_state.update(state_update)

                
                # 5. Save and Broadcast Final Result
                if final_state:
                    response_text = final_state.get('response', '') or "Task completed."
                    generated_sql = final_state.get('generated_sql')
                    query_results = final_state.get('query_results', [])
                    row_count = len(query_results) if query_results else 0
                    
                    # Determine result type
                    if generated_sql:
                        result_type = 'table'
                    elif query_results:
                        result_type = 'table'
                    else:
                        result_type = 'text'

                    # Save assistant response
                    await system_db.add_message(
                        conversation_id,
                        'assistant',
                        response_text,
                        metadata={
                            'sql': generated_sql,
                            'row_count': row_count,
                            'query_results': query_results if query_results else [],
                            'result_type': result_type,
                            'agent_id': agent_id
                        },
                        thread_id=thread_id
                    )

                    await broadcast('query_complete', {
                        'message_id': message_id,
                        'conversation_id': conversation_id,
                        'response': response_text,
                        'thread_id': thread_id,
                        'result_type': result_type,
                        'agent_id': agent_id,
                        'sql': generated_sql,
                        'row_count': row_count,
                        'preview_data': query_results[:10] if query_results else [],
                        'has_more': len(query_results) > 10 if query_results else False
                    })
                else:
                    logger.error("No final state returned from agent execution")
                    # Fallback
                    await broadcast('query_complete', {
                        'message_id': message_id,
                        'conversation_id': conversation_id,
                        'response': "Agent finished but returned no content.",
                        'thread_id': thread_id
                    })


                await system_db.update_agent_last_used(agent_id)
                if api_key_id:
                    await system_db.update_api_key_usage(api_key_id)

            except Exception as e:
                import traceback
                error_msg = str(e)
                logger.error("Query processing failed", error=error_msg, traceback=traceback.format_exc())
                await broadcast('query_error', {
                    'message_id': message_id,
                    'conversation_id': conversation_id,
                    'error': 'Query processing failed',
                    'details': error_msg
                })

        # Submit job
        job_manager.submit_job(conversation_id, job_coroutine(), sid)

    except Exception as e:
        logger.error("Query setup failed", sid=sid, error=str(e))
        await sio.emit('query_error', {'message_id': message_id, 'error': str(e)}, room=sid)


@sio.event
async def clear_context(sid):
        await sio.emit('context_cleared', {}, room=sid)

