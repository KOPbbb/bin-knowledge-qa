from unittest.mock import MagicMock

import pytest

pytest.importorskip("langchain_core")

from langchain_core.messages import AIMessage, HumanMessage

pytest.importorskip("langchain")

from deerflow.agents.middlewares.kb_middleware import KnowledgeBaseMiddleware


def test_kb_middleware_attaches_citations_to_ai_message_additional_kwargs():
    mw = KnowledgeBaseMiddleware()

    state = {
        "kb_selection": {"kb_ids": ["kb1"], "retrieval_mode": "kb_only"},
        "citations": [
            {
                "chunk_id": "c1",
                "kb_id": "kb1",
                "doc_id": "d1",
                "doc_title": "Doc",
                "source_uri": "file.md",
                "snippet": "hello",
                "score": 0.9,
            }
        ],
        "messages": [HumanMessage(content="q"), AIMessage(content="a")],
    }

    result = mw.after_model(state, runtime=MagicMock())
    assert result is not None
    messages = result["messages"]
    assert messages[-1].additional_kwargs["citations"][0]["chunk_id"] == "c1"
    assert messages[-1].additional_kwargs["kb_selection"]["kb_ids"] == ["kb1"]


def test_kb_middleware_does_not_attach_to_tool_call_ai_message():
    mw = KnowledgeBaseMiddleware()
    state = {
        "kb_selection": {"kb_ids": ["kb1"], "retrieval_mode": "kb_only"},
        "citations": [{"chunk_id": "c1"}],
        "messages": [
            HumanMessage(content="q"),
            AIMessage(content="", tool_calls=[{"name": "bash", "id": "tc1", "args": {}}]),
        ],
    }
    assert mw.after_model(state, runtime=MagicMock()) is None
