from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import List, Optional
import structlog

from services.config import settings
from services.embedding_service import EmbeddingService
from services.auth import require_admin, User

router = APIRouter()
logger = structlog.get_logger()

embedding_service = EmbeddingService()


class EmbeddingRequest(BaseModel):
    texts: List[str]
    model: Optional[str] = None


class EmbeddingResponse(BaseModel):
    embeddings: List[List[float]]


class HealthResponse(BaseModel):
    status: str
    version: str


@router.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint."""
    return HealthResponse(status="healthy", version="1.0.0")


@router.post("/embeddings/generate", response_model=EmbeddingResponse)
async def generate_embeddings(
    request: EmbeddingRequest,
    user: User = Depends(require_admin)
):
    """Generate embeddings for the given texts."""
    try:
        embeddings = await embedding_service.generate_embeddings(
            request.texts,
            model=request.model or settings.embedding_model
        )
        return EmbeddingResponse(embeddings=embeddings)
    except Exception as e:
        logger.error("Embedding generation failed", error=str(e))
        raise HTTPException(status_code=500, detail=str(e))
