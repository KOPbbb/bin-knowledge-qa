import logging
import re
from typing import NotRequired, override

from langchain.agents import AgentState
from langchain.agents.middleware import AgentMiddleware
from langchain_core.messages import AIMessage, HumanMessage
from langgraph.runtime import Runtime

from deerflow.knowledge_base.store import KnowledgeBaseStore


logger = logging.getLogger(__name__)


class KBMiddlewareState(AgentState):
    citations: NotRequired[list[dict] | None]
    kb_selection: NotRequired[dict | None]


_UPLOADED_FILES_RE = re.compile(r"<uploaded_files>[\s\S]*?<\/uploaded_files>", re.IGNORECASE)
_KB_CONTEXT_RE = re.compile(r"<kb_context>[\s\S]*?<\/kb_context>", re.IGNORECASE)


def _strip_hidden_context(text: str) -> str:
    return _KB_CONTEXT_RE.sub("", _UPLOADED_FILES_RE.sub("", text)).strip()


def _extract_text_from_human_message(message: HumanMessage) -> str:
    if isinstance(message.content, str):
        return _strip_hidden_context(message.content)
    if isinstance(message.content, list):
        parts: list[str] = []
        for block in message.content:
            if isinstance(block, dict) and block.get("type") == "text":
                t = str(block.get("text") or "")
                if t.strip():
                    parts.append(_strip_hidden_context(t))
        return "\n".join([p for p in parts if p.strip()]).strip()
    return ""


def _build_kb_context(hits: list[dict]) -> str:
    lines = ["<kb_context>"]
    lines.append("The following sources are from your selected knowledge bases:")
    lines.append("")
    for i, h in enumerate(hits, start=1):
        title = (h.get("doc_title") or "").strip() or "Document"
        uri = (h.get("source_uri") or "").strip()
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


class KnowledgeBaseMiddleware(AgentMiddleware[KBMiddlewareState]):
    state_schema = KBMiddlewareState

    def __init__(self, base_dir: str | None = None, top_k: int = 8):
        super().__init__()
        self._base_dir = base_dir
        self._stores: dict[str, KnowledgeBaseStore] = {}
        self._top_k = max(1, min(int(top_k), 20))

    def _get_store(self, workspace_id: str) -> KnowledgeBaseStore:
        ws = workspace_id.strip() or "default"
        store = self._stores.get(ws)
        if store is None:
            store = KnowledgeBaseStore(base_dir=self._base_dir, workspace_id=ws)
            self._stores[ws] = store
        return store

    @override
    def before_agent(self, state: KBMiddlewareState, runtime: Runtime) -> dict | None:
        context = runtime.context or {}
        kb_ids = context.get("kb_ids")
        retrieval_mode = context.get("retrieval_mode")
        workspace_id = str(context.get("workspace_id") or "default")
        if not isinstance(kb_ids, list):
            kb_ids = None
        if retrieval_mode not in ("kb_only", "kb_plus_web", "model_only"):
            retrieval_mode = "kb_only"
        kb_ids_list = [str(x) for x in (kb_ids or []) if str(x).strip()]

        if retrieval_mode == "model_only" or len(kb_ids_list) == 0:
            return {
                "kb_selection": {"kb_ids": kb_ids_list, "retrieval_mode": retrieval_mode},
                "citations": [],
            }

        messages = list(state.get("messages", []))
        if not messages:
            return None

        last_message_index = len(messages) - 1
        last_message = messages[last_message_index]
        if not isinstance(last_message, HumanMessage):
            return None

        query = _extract_text_from_human_message(last_message)
        if not query:
            return {
                "kb_selection": {"kb_ids": kb_ids_list, "retrieval_mode": retrieval_mode},
                "citations": [],
            }

        hits = self._get_store(workspace_id).search(kb_ids_list, query, limit=self._top_k)
        citations = [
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

        if not citations:
            return {
                "kb_selection": {"kb_ids": kb_ids_list, "retrieval_mode": retrieval_mode},
                "citations": [],
            }

        kb_context = _build_kb_context(citations)
        original_content: str
        if isinstance(last_message.content, str):
            original_content = last_message.content
            original_content = _KB_CONTEXT_RE.sub("", original_content).strip()
            updated_content = f"{kb_context}\n{original_content}".strip()
        else:
            updated_content = f"{kb_context}\n{query}".strip()

        updated_message = HumanMessage(
            content=updated_content,
            id=last_message.id,
            additional_kwargs=last_message.additional_kwargs,
        )
        messages[last_message_index] = updated_message
        logger.debug("Injected %s KB citations into human message", len(citations))
        return {
            "kb_selection": {"kb_ids": kb_ids_list, "retrieval_mode": retrieval_mode},
            "citations": citations,
            "messages": messages,
        }

    @override
    def after_model(self, state: KBMiddlewareState, runtime: Runtime) -> dict | None:
        citations = state.get("citations")
        kb_selection = state.get("kb_selection")
        if not citations:
            return None

        messages = list(state.get("messages", []))
        if not messages:
            return None

        last_index = len(messages) - 1
        last_msg = messages[last_index]
        if not isinstance(last_msg, AIMessage):
            return None

        if getattr(last_msg, "tool_calls", None):
            return None

        existing = dict(last_msg.additional_kwargs or {})
        if existing.get("citations"):
            return None

        existing["citations"] = citations
        if kb_selection is not None:
            existing["kb_selection"] = kb_selection

        messages[last_index] = AIMessage(
            content=last_msg.content,
            id=last_msg.id,
            additional_kwargs=existing,
        )
        return {"messages": messages}
