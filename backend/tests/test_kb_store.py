from pathlib import Path

import pytest

from deerflow.knowledge_base.store import KnowledgeBaseStore


def test_kb_create_list_update(tmp_path: Path):
    store = KnowledgeBaseStore(base_dir=str(tmp_path))
    kb = store.create_kb("Demo KB", "desc")
    assert kb["name"] == "Demo KB"
    assert kb["archived"] is False

    listed = store.list_kbs()
    assert len(listed) == 1
    assert listed[0]["id"] == kb["id"]

    updated = store.update_kb(kb["id"], name="Demo KB 2", description=None, archived=True)
    assert updated["name"] == "Demo KB 2"
    assert updated["archived"] is True
    assert store.list_kbs() == []
    assert len(store.list_kbs(include_archived=True)) == 1


def test_kb_store_and_search(tmp_path: Path):
    store = KnowledgeBaseStore(base_dir=str(tmp_path))
    kb = store.create_kb("KB")
    stored = store.store_url_markdown(kb["id"], "Doc", "https://example.com", "# Doc\n\nHello world.\n")
    doc = store.create_document_from_path(
        kb_id=kb["id"],
        title="Doc",
        source_type="url",
        source_uri="https://example.com",
        stored_path=stored,
        markdown_path=stored,
        status="uploaded",
    )
    chunks_added = store.add_chunks(kb["id"], doc["id"], ["hello world", "another chunk"])
    assert chunks_added == 2

    hits = store.search([kb["id"]], "hello", limit=5)
    assert len(hits) >= 1
    assert hits[0].doc_id == doc["id"]
    assert "hello" in hits[0].snippet.lower() or "hello" in hits[0].doc_title.lower()


def test_kb_search_kb_filter(tmp_path: Path):
    store = KnowledgeBaseStore(base_dir=str(tmp_path))
    kb1 = store.create_kb("KB1")
    kb2 = store.create_kb("KB2")

    doc1_path = store.store_url_markdown(kb1["id"], "Doc1", "u1", "alpha beta")
    doc1 = store.create_document_from_path(kb1["id"], "Doc1", "url", "u1", doc1_path, doc1_path, "uploaded")
    store.add_chunks(kb1["id"], doc1["id"], ["alpha beta"])

    doc2_path = store.store_url_markdown(kb2["id"], "Doc2", "u2", "alpha gamma")
    doc2 = store.create_document_from_path(kb2["id"], "Doc2", "url", "u2", doc2_path, doc2_path, "uploaded")
    store.add_chunks(kb2["id"], doc2["id"], ["alpha gamma"])

    hits1 = store.search([kb1["id"]], "alpha", limit=10)
    assert all(h.kb_id == kb1["id"] for h in hits1)

    hits2 = store.search([kb2["id"]], "alpha", limit=10)
    assert all(h.kb_id == kb2["id"] for h in hits2)


@pytest.mark.parametrize(
    "max_chars,overlap",
    [(200, 0), (400, 80), (900, 160)],
)
def test_chunking_behavior(max_chars: int, overlap: int):
    from deerflow.knowledge_base.chunking import chunk_text

    text = "a" * 2000
    chunks = chunk_text(text, max_chars, overlap)
    assert len(chunks) >= 2
    assert all(len(c) <= 2000 for c in chunks)

