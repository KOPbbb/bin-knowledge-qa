import asyncio
from pathlib import Path

import httpx
from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from pydantic import BaseModel, Field

from deerflow.knowledge_base.store import KnowledgeBaseStore
from deerflow.knowledge_base.chunking import chunk_text
from deerflow.utils.file_conversion import CONVERTIBLE_EXTENSIONS, convert_file_to_markdown
from deerflow.utils.readability import ReadabilityExtractor

from app.gateway.security import require_admin


router = APIRouter(prefix="/api/kb", tags=["knowledge-base"])


class CreateKBRequest(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)


class UpdateKBRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    archived: bool | None = None


class CreateURLDocumentRequest(BaseModel):
    url: str


class IndexRequest(BaseModel):
    max_chunk_chars: int = 900
    overlap_chars: int = 160


class SearchRequest(BaseModel):
    kb_ids: list[str] = Field(default_factory=list)
    query: str
    limit: int = Field(default=8, ge=1, le=20)


def _build_kb_context(hits: list[dict]) -> str:
    lines = ["<kb_context>"]
    lines.append("The following sources are from your selected knowledge bases:")
    lines.append("")
    for i, h in enumerate(hits, start=1):
        title = (h.get("doc_title") or "").strip() or "Document"
        uri = (h.get("source_uri") or "").strip() or ""
        snip = (h.get("snippet") or "").strip()
        lines.append(f"[{i}] {title}")
        if uri:
            lines.append(f"Source: {uri}")
        if snip:
            lines.append(f"Snippet: {snip}")
        lines.append("")
    lines.append("Use these sources when answering. When possible, cite [n] indices.")
    lines.append("</kb_context>")
    return "\n".join(lines).strip() + "\n"


_stores: dict[str, KnowledgeBaseStore] = {}


def _get_workspace_id(request: Request) -> str:
    ws = (request.headers.get("x-deerflow-workspace-id") or "default").strip()
    return ws or "default"


def _get_store(request: Request) -> KnowledgeBaseStore:
    ws = _get_workspace_id(request)
    store = _stores.get(ws)
    if store is None:
        store = KnowledgeBaseStore(workspace_id=ws)
        _stores[ws] = store
    return store


@router.get("")
async def list_kbs(request: Request, include_archived: bool = False) -> dict:
    store = _get_store(request)
    kbs = await asyncio.to_thread(store.list_kbs, include_archived)
    return {"knowledge_bases": kbs}


@router.post("")
async def create_kb(body: CreateKBRequest, request: Request) -> dict:
    require_admin(request)
    store = _get_store(request)
    kb = await asyncio.to_thread(store.create_kb, body.name, body.description)
    return {"knowledge_base": kb}


@router.patch("/{kb_id}")
async def update_kb(kb_id: str, body: UpdateKBRequest, request: Request) -> dict:
    require_admin(request)
    store = _get_store(request)
    try:
        kb = await asyncio.to_thread(store.update_kb, kb_id, body.name, body.description, body.archived)
    except KeyError:
        raise HTTPException(status_code=404, detail="Knowledge base not found")
    return {"knowledge_base": kb}


@router.get("/{kb_id}/documents")
async def list_documents(kb_id: str, request: Request) -> dict:
    store = _get_store(request)
    docs = await asyncio.to_thread(store.list_documents, kb_id)
    return {"documents": docs}


@router.post("/{kb_id}/documents/upload")
async def upload_documents(kb_id: str, request: Request, files: list[UploadFile] = File(...)) -> dict:
    require_admin(request)
    store = _get_store(request)
    created = []
    for f in files:
        content = await f.read()
        stored_path = await asyncio.to_thread(store.store_upload_file, kb_id, f.filename or "file", content)
        md_path: Path | None = None
        status = "uploaded"
        title = Path(f.filename or stored_path.name).stem
        if stored_path.suffix.lower() in CONVERTIBLE_EXTENSIONS:
            status = "parsing"
            md_path = await convert_file_to_markdown(stored_path)
            status = "uploaded" if md_path else "failed"
        elif stored_path.suffix.lower() in {".md", ".txt"}:
            md_path = stored_path
        doc = await asyncio.to_thread(
            store.create_document_from_path,
            kb_id,
            title,
            "upload",
            stored_path.name,
            stored_path,
            md_path,
            status,
        )
        created.append(doc)
    return {"documents": created}


@router.post("/{kb_id}/documents/url")
async def create_document_from_url(kb_id: str, body: CreateURLDocumentRequest, request: Request) -> dict:
    require_admin(request)
    store = _get_store(request)
    url = body.url.strip()
    if not url:
        raise HTTPException(status_code=400, detail="url is required")
    async with httpx.AsyncClient(follow_redirects=True, timeout=20) as client:
        resp = await client.get(url)
        resp.raise_for_status()
        html = resp.text
    article = ReadabilityExtractor().extract_article(html)
    article.url = url
    markdown = article.to_markdown(including_title=True)
    stored_path = await asyncio.to_thread(store.store_url_markdown, kb_id, article.title, url, markdown)
    doc = await asyncio.to_thread(
        store.create_document_from_path,
        kb_id,
        article.title,
        "url",
        url,
        stored_path,
        stored_path,
        "uploaded",
    )
    return {"document": doc}


@router.post("/{kb_id}/index")
async def index_kb(kb_id: str, body: IndexRequest, request: Request) -> dict:
    require_admin(request)
    store = _get_store(request)
    docs = await asyncio.to_thread(store.list_documents, kb_id)
    await asyncio.to_thread(store.clear_kb_chunks, kb_id)
    indexed_docs = 0
    chunk_count = 0
    for d in docs:
        doc_id = d["id"]
        await asyncio.to_thread(store.update_document_status, doc_id, "parsing")
        paths = await asyncio.to_thread(store.get_document_paths, doc_id)
        md_path = paths.get("markdown_path")
        text = ""
        if md_path and Path(md_path).is_file():
            text = Path(md_path).read_text(encoding="utf-8", errors="replace")
        elif Path(paths["stored_path"]).is_file():
            text = Path(paths["stored_path"]).read_text(encoding="utf-8", errors="replace")
        chunks = chunk_text(text, body.max_chunk_chars, body.overlap_chars)
        if chunks:
            added = await asyncio.to_thread(store.add_chunks, kb_id, doc_id, chunks)
            chunk_count += added
            indexed_docs += 1
            await asyncio.to_thread(store.update_document_status, doc_id, "indexed")
        else:
            await asyncio.to_thread(store.update_document_status, doc_id, "failed")
    return {"indexed_documents": indexed_docs, "chunks": chunk_count}


@router.post("/search")
async def search_kb(body: SearchRequest, request: Request) -> dict:
    store = _get_store(request)
    hits = await asyncio.to_thread(store.search, body.kb_ids, body.query, body.limit)
    results = [
        {
            "chunk_id": h.chunk_id,
            "kb_id": h.kb_id,
            "doc_id": h.doc_id,
            "doc_title": h.doc_title,
            "source_uri": h.source_uri,
            "snippet": h.snippet,
            "score": h.score,
        }
        for h in hits
    ]
    return {"hits": results, "kb_context": _build_kb_context(results) if results else ""}

