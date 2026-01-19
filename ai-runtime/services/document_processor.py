"""
Document Processor Service for Knowledge Base.

Handles document text extraction, chunking, and embedding generation.
"""

import os
import re
import uuid
import asyncio
import aiohttp
import aiofiles
from typing import List, Dict, Any, Optional, Tuple
from pathlib import Path
from datetime import datetime
import structlog
import tiktoken

from services.config import settings
from services.embedding_service import EmbeddingService
from services.system_db import SystemDBService

logger = structlog.get_logger()


class DocumentChunk:
    """Represents a chunk of a document."""

    def __init__(
        self,
        text: str,
        chunk_index: int,
        page_number: Optional[int] = None,
        section_title: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ):
        self.text = text
        self.chunk_index = chunk_index
        self.page_number = page_number
        self.section_title = section_title
        self.metadata = metadata or {}
        self.token_count = self._count_tokens(text)

    @staticmethod
    def _count_tokens(text: str) -> int:
        """Count tokens using tiktoken."""
        try:
            enc = tiktoken.encoding_for_model("gpt-4")
            return len(enc.encode(text))
        except Exception:
            # Fallback to approximate count
            return len(text) // 4


class DocumentProcessor:
    """
    Processes documents for the knowledge base.

    Handles:
    - Text extraction from PDF, DOCX, TXT, MD, HTML
    - Adaptive chunking based on document size
    - Embedding generation
    - Storage in database
    """

    def __init__(self, db_service: SystemDBService):
        self.db = db_service
        self.embedding_service = EmbeddingService()
        self.batch_size = 50  # Max chunks per embedding batch

    async def process_document(self, document_id: str) -> bool:
        """
        Process a document: extract text, chunk, generate embeddings, store.

        Args:
            document_id: The document ID to process

        Returns:
            True if processing succeeded
        """
        try:
            # Get document from database
            document = await self.db.get_knowledge_document(document_id)
            if not document:
                logger.error("Document not found", document_id=document_id)
                return False

            # Update status to processing
            await self.db.update_knowledge_document(document_id, {
                "status": "processing",
                "error_message": None,
            })

            logger.info(
                "Processing document",
                document_id=document_id,
                file_type=document.get("file_type"),
                source_type=document.get("source_type"),
            )

            # Extract text based on source type
            if document.get("source_type") == "url_import":
                text, metadata = await self._extract_from_url(document.get("source_url"))
            else:
                text, metadata = await self._extract_from_file(
                    document.get("file_path"),
                    document.get("file_type"),
                )

            if not text or not text.strip():
                raise ValueError("No text content extracted from document")

            # Chunk the text
            chunks = self._chunk_text(
                text=text,
                chunk_size=document.get("chunk_size", 1000),
                chunk_overlap=document.get("chunk_overlap", 200),
                metadata=metadata,
            )

            logger.info("Chunked document", document_id=document_id, chunk_count=len(chunks))

            # Generate embeddings in batches
            await self._generate_and_store_embeddings(
                document_id=document_id,
                organization_id=document.get("organization_id"),
                chunks=chunks,
            )

            # Update document status
            await self.db.update_knowledge_document(document_id, {
                "status": "completed",
                "chunk_count": len(chunks),
                "processed_at": datetime.now(),
            })

            logger.info(
                "Document processing complete",
                document_id=document_id,
                chunk_count=len(chunks),
            )

            return True

        except Exception as e:
            logger.error(
                "Document processing failed",
                document_id=document_id,
                error=str(e),
            )

            await self.db.update_knowledge_document(document_id, {
                "status": "failed",
                "error_message": str(e),
            })

            return False

    async def _extract_from_file(
        self,
        file_path: str,
        file_type: str,
    ) -> Tuple[str, Dict[str, Any]]:
        """
        Extract text from a file.

        Args:
            file_path: Path to the file
            file_type: Type of file (pdf, docx, txt, md, html)

        Returns:
            Tuple of (extracted_text, metadata)
        """
        if not file_path or not os.path.exists(file_path):
            raise FileNotFoundError(f"File not found: {file_path}")

        metadata = {"file_path": file_path, "file_type": file_type}

        if file_type == "pdf":
            return await self._extract_pdf(file_path), metadata
        elif file_type == "docx":
            return await self._extract_docx(file_path), metadata
        elif file_type in ("txt", "md"):
            return await self._extract_text(file_path), metadata
        elif file_type == "html":
            return await self._extract_html_file(file_path), metadata
        else:
            raise ValueError(f"Unsupported file type: {file_type}")

    async def _extract_from_url(self, url: str) -> Tuple[str, Dict[str, Any]]:
        """
        Fetch and extract text from a URL.

        Args:
            url: URL to fetch

        Returns:
            Tuple of (extracted_text, metadata)
        """
        metadata = {"source_url": url}

        async with aiohttp.ClientSession() as session:
            async with session.get(url, timeout=aiohttp.ClientTimeout(total=60)) as response:
                response.raise_for_status()
                content_type = response.headers.get("Content-Type", "")

                if "pdf" in content_type:
                    # Download PDF to temp file and extract
                    content = await response.read()
                    temp_path = f"/tmp/url_doc_{uuid.uuid4()}.pdf"
                    async with aiofiles.open(temp_path, "wb") as f:
                        await f.write(content)
                    try:
                        text = await self._extract_pdf(temp_path)
                    finally:
                        os.remove(temp_path)
                    return text, metadata

                elif "html" in content_type or "text/html" in content_type:
                    html_content = await response.text()
                    return self._extract_html_content(html_content), metadata

                elif "text/" in content_type:
                    text = await response.text()
                    return text, metadata

                else:
                    # Try to read as text
                    try:
                        text = await response.text()
                        return text, metadata
                    except Exception:
                        raise ValueError(f"Unsupported content type: {content_type}")

    async def _extract_pdf(self, file_path: str) -> str:
        """Extract text from PDF using PyMuPDF."""
        try:
            import fitz  # PyMuPDF
        except ImportError:
            raise ImportError("PyMuPDF (fitz) is required for PDF processing. Install with: pip install pymupdf")

        text_parts = []

        doc = fitz.open(file_path)
        for page_num, page in enumerate(doc, 1):
            page_text = page.get_text()
            if page_text.strip():
                text_parts.append(f"[Page {page_num}]\n{page_text}")

        doc.close()

        return "\n\n".join(text_parts)

    async def _extract_docx(self, file_path: str) -> str:
        """Extract text from DOCX."""
        try:
            from docx import Document
        except ImportError:
            raise ImportError("python-docx is required for DOCX processing. Install with: pip install python-docx")

        doc = Document(file_path)
        paragraphs = [para.text for para in doc.paragraphs if para.text.strip()]

        return "\n\n".join(paragraphs)

    async def _extract_text(self, file_path: str) -> str:
        """Extract text from plain text file."""
        async with aiofiles.open(file_path, "r", encoding="utf-8") as f:
            return await f.read()

    async def _extract_html_file(self, file_path: str) -> str:
        """Extract text from HTML file."""
        async with aiofiles.open(file_path, "r", encoding="utf-8") as f:
            html_content = await f.read()
        return self._extract_html_content(html_content)

    def _extract_html_content(self, html_content: str) -> str:
        """Extract text from HTML content."""
        try:
            from bs4 import BeautifulSoup
        except ImportError:
            raise ImportError("BeautifulSoup is required for HTML processing. Install with: pip install beautifulsoup4")

        soup = BeautifulSoup(html_content, "html.parser")

        # Remove script and style elements
        for script in soup(["script", "style", "nav", "footer", "header"]):
            script.decompose()

        # Get text
        text = soup.get_text(separator="\n")

        # Clean up whitespace
        lines = (line.strip() for line in text.splitlines())
        chunks = (phrase.strip() for line in lines for phrase in line.split("  "))
        text = "\n".join(chunk for chunk in chunks if chunk)

        return text

    def _chunk_text(
        self,
        text: str,
        chunk_size: int,
        chunk_overlap: int,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> List[DocumentChunk]:
        """
        Split text into chunks using recursive character splitting.

        Args:
            text: Text to chunk
            chunk_size: Target chunk size in characters
            chunk_overlap: Overlap between chunks
            metadata: Optional metadata to include

        Returns:
            List of DocumentChunk objects
        """
        # Use LangChain's RecursiveCharacterTextSplitter pattern
        separators = ["\n\n", "\n", ". ", " ", ""]
        chunks = []

        current_chunks = self._split_by_separator(text, separators, chunk_size, chunk_overlap)

        # Extract page numbers and section titles from chunks
        for idx, chunk_text in enumerate(current_chunks):
            # Try to extract page number from chunk
            page_match = re.search(r'\[Page (\d+)\]', chunk_text)
            page_number = int(page_match.group(1)) if page_match else None

            # Try to extract section title (lines that look like headers)
            section_title = None
            lines = chunk_text.split('\n')
            for line in lines[:3]:  # Check first 3 lines
                line = line.strip()
                if line and len(line) < 100 and not line.endswith('.'):
                    if line.isupper() or line.istitle():
                        section_title = line
                        break

            chunks.append(DocumentChunk(
                text=chunk_text.strip(),
                chunk_index=idx,
                page_number=page_number,
                section_title=section_title,
                metadata=metadata,
            ))

        return chunks

    def _split_by_separator(
        self,
        text: str,
        separators: List[str],
        chunk_size: int,
        chunk_overlap: int,
    ) -> List[str]:
        """
        Recursively split text by separators.

        Args:
            text: Text to split
            separators: List of separators to try (in order)
            chunk_size: Target chunk size
            chunk_overlap: Overlap between chunks

        Returns:
            List of text chunks
        """
        if not separators:
            # Base case: split into fixed-size chunks
            return self._split_text_fixed(text, chunk_size, chunk_overlap)

        separator = separators[0]
        remaining_separators = separators[1:]

        # Split by current separator
        if separator:
            splits = text.split(separator)
        else:
            # Empty separator means split by character
            splits = list(text)

        # Merge small splits and recursively split large ones
        chunks = []
        current_chunk = []
        current_length = 0

        for split in splits:
            split_length = len(split)

            if current_length + split_length > chunk_size and current_chunk:
                # Save current chunk
                chunk_text = separator.join(current_chunk)
                chunks.append(chunk_text)

                # Start new chunk with overlap
                overlap_text = self._get_overlap_text(current_chunk, separator, chunk_overlap)
                current_chunk = [overlap_text] if overlap_text else []
                current_length = len(overlap_text) if overlap_text else 0

            if split_length > chunk_size:
                # Recursively split large segments
                sub_chunks = self._split_by_separator(
                    split, remaining_separators, chunk_size, chunk_overlap
                )
                for sub_chunk in sub_chunks:
                    chunks.append(sub_chunk)
                current_chunk = []
                current_length = 0
            else:
                current_chunk.append(split)
                current_length += split_length + len(separator)

        # Don't forget the last chunk
        if current_chunk:
            chunks.append(separator.join(current_chunk))

        return chunks

    def _split_text_fixed(self, text: str, chunk_size: int, chunk_overlap: int) -> List[str]:
        """Split text into fixed-size chunks."""
        chunks = []
        start = 0

        while start < len(text):
            end = start + chunk_size
            chunks.append(text[start:end])
            start = end - chunk_overlap

        return chunks

    def _get_overlap_text(
        self,
        chunk_parts: List[str],
        separator: str,
        overlap_size: int,
    ) -> str:
        """Get the overlap portion from the end of a chunk."""
        chunk_text = separator.join(chunk_parts)
        if len(chunk_text) <= overlap_size:
            return chunk_text
        return chunk_text[-overlap_size:]

    async def _generate_and_store_embeddings(
        self,
        document_id: str,
        organization_id: str,
        chunks: List[DocumentChunk],
    ) -> None:
        """
        Generate embeddings for chunks and store in database.

        Args:
            document_id: Document ID
            organization_id: Organization ID
            chunks: List of document chunks
        """
        # Process in batches
        for i in range(0, len(chunks), self.batch_size):
            batch = chunks[i:i + self.batch_size]
            texts = [chunk.text for chunk in batch]

            # Generate embeddings
            embeddings = await self.embedding_service.generate_embeddings(texts)

            # Store in database
            for chunk, embedding in zip(batch, embeddings):
                await self.db.create_knowledge_vector({
                    "id": str(uuid.uuid4()),
                    "document_id": document_id,
                    "organization_id": organization_id,
                    "chunk_index": chunk.chunk_index,
                    "chunk_text": chunk.text,
                    "embedding_vector": embedding,
                    "embedding_model": self.embedding_service.model,
                    "page_number": chunk.page_number,
                    "section_title": chunk.section_title,
                    "token_count": chunk.token_count,
                    "metadata": chunk.metadata,
                })

            logger.debug(
                "Stored embedding batch",
                document_id=document_id,
                batch_start=i,
                batch_size=len(batch),
            )


# Singleton instance
document_processor: Optional[DocumentProcessor] = None


def get_document_processor(db_service: SystemDBService) -> DocumentProcessor:
    """Get or create the document processor singleton."""
    global document_processor
    if document_processor is None:
        document_processor = DocumentProcessor(db_service)
    return document_processor
