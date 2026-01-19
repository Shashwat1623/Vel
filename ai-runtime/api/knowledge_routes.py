"""
Knowledge Base API Routes.

Internal API endpoints for document processing and semantic search.
"""

from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import structlog

from services.system_db import SystemDBService
from services.document_processor import get_document_processor
from services.embedding_service import EmbeddingService

router = APIRouter(prefix="/internal/knowledge", tags=["knowledge"])
logger = structlog.get_logger()

system_db = SystemDBService()
embedding_service = EmbeddingService()


class ProcessDocumentRequest(BaseModel):
    document_id: str


class ProcessDocumentResponse(BaseModel):
    success: bool
    message: str
    document_id: str


class SearchRequest(BaseModel):
    query: str
    organization_id: str
    top_k: int = 5
    similarity_threshold: float = 0.7
    document_ids: Optional[List[str]] = None
    latest_only: bool = True
    include_metadata: bool = True


class SearchResult(BaseModel):
    id: str
    document_id: str
    document_title: str
    chunk_text: str
    chunk_index: int
    similarity_score: float
    page_number: Optional[int] = None
    section_title: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class SearchResponse(BaseModel):
    results: List[SearchResult]
    query: str
    total: int


@router.post("/process", response_model=ProcessDocumentResponse)
async def process_document(
    request: ProcessDocumentRequest,
    background_tasks: BackgroundTasks,
):
    """
    Trigger document processing (text extraction, chunking, embedding).

    This endpoint is called by the admin backend when a document is uploaded.
    Processing happens asynchronously in the background.
    """
    document_id = request.document_id

    # Verify document exists
    document = await system_db.get_knowledge_document(document_id)
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    # Check if already processing
    if document.get("status") == "processing":
        return ProcessDocumentResponse(
            success=True,
            message="Document is already being processed",
            document_id=document_id,
        )

    # Add processing task to background
    processor = get_document_processor(system_db)
    background_tasks.add_task(processor.process_document, document_id)

    logger.info("Document processing triggered", document_id=document_id)

    return ProcessDocumentResponse(
        success=True,
        message="Document processing started",
        document_id=document_id,
    )


@router.post("/search", response_model=SearchResponse)
async def search_documents(request: SearchRequest):
    """
    Perform semantic search across knowledge base documents.

    Uses vector similarity search with pgvector to find relevant chunks.
    """
    try:
        # Generate embedding for query
        query_embedding = await embedding_service.generate_single_embedding(request.query)

        if not query_embedding:
            raise HTTPException(status_code=500, detail="Failed to generate query embedding")

        # Search vectors
        results = await system_db.search_knowledge_vectors(
            query_embedding=query_embedding,
            organization_id=request.organization_id,
            top_k=request.top_k,
            similarity_threshold=request.similarity_threshold,
            document_ids=request.document_ids,
            latest_only=request.latest_only,
        )

        # Format results
        search_results = []
        for result in results:
            search_result = SearchResult(
                id=result["id"],
                document_id=result["document_id"],
                document_title=result["document_title"],
                chunk_text=result["chunk_text"],
                chunk_index=result["chunk_index"],
                similarity_score=result["similarity_score"],
                page_number=result.get("page_number"),
                section_title=result.get("section_title"),
            )

            if request.include_metadata:
                search_result.metadata = result.get("metadata")

            search_results.append(search_result)

        logger.info(
            "Knowledge search completed",
            query=request.query[:100],
            organization_id=request.organization_id,
            results_count=len(search_results),
        )

        return SearchResponse(
            results=search_results,
            query=request.query,
            total=len(search_results),
        )

    except Exception as e:
        logger.error("Knowledge search failed", error=str(e))
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/status/{document_id}")
async def get_document_status(document_id: str):
    """
    Get the processing status of a document.
    """
    document = await system_db.get_knowledge_document(document_id)
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    return {
        "document_id": document_id,
        "status": document.get("status"),
        "chunk_count": document.get("chunk_count", 0),
        "error_message": document.get("error_message"),
        "processed_at": document.get("processed_at"),
    }
