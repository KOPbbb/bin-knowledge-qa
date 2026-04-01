import re
import sqlite3
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from deerflow.config.paths import Paths, get_paths


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


_SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def _safe_filename(name: str) -> str:
    base = Path(name).name
    base = _SAFE_FILENAME_RE.sub("_", base).strip("_")
    return base or "file"


@dataclass(frozen=True)
class KBSearchHit:
    chunk_id: str
    kb_id: str
    doc_id: str
    doc_title: str
    source_uri: str
    snippet: str
    score: float


class KnowledgeBaseStore:
    def __init__(self, base_dir: str | None = None, workspace_id: str | None = None) -> None:
        self._paths = Paths(base_dir) if base_dir else get_paths()
        resolved_workspace_id = (workspace_id or "default").strip() or "default"
        safe_workspace = _SAFE_FILENAME_RE.sub("_", resolved_workspace_id).strip("_") or "default"

        kb_root = self._paths.base_dir / "kb"
        legacy_db_path = kb_root / "kb.sqlite3"
        workspace_dir = kb_root / "workspaces" / safe_workspace
        workspace_db_path = workspace_dir / "kb.sqlite3"

        if safe_workspace == "default" and legacy_db_path.exists() and not workspace_db_path.exists():
            self._kb_dir = kb_root
            self._db_path = legacy_db_path
        else:
            self._kb_dir = workspace_dir
            self._kb_dir.mkdir(parents=True, exist_ok=True)
            self._db_path = workspace_db_path

        self._init_db()

    @property
    def kb_dir(self) -> Path:
        return self._kb_dir

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self._db_path))
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA foreign_keys=OFF")
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS knowledge_bases (
                  id TEXT PRIMARY KEY,
                  name TEXT NOT NULL,
                  description TEXT,
                  archived INTEGER NOT NULL DEFAULT 0,
                  created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS kb_documents (
                  id TEXT PRIMARY KEY,
                  kb_id TEXT NOT NULL,
                  title TEXT,
                  source_type TEXT NOT NULL,
                  source_uri TEXT NOT NULL,
                  stored_path TEXT NOT NULL,
                  markdown_path TEXT,
                  status TEXT NOT NULL,
                  created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS kb_chunks (
                  id TEXT PRIMARY KEY,
                  kb_id TEXT NOT NULL,
                  doc_id TEXT NOT NULL,
                  content TEXT NOT NULL,
                  created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE VIRTUAL TABLE IF NOT EXISTS kb_chunks_fts
                USING fts5(
                  content,
                  chunk_id UNINDEXED,
                  kb_id UNINDEXED,
                  doc_id UNINDEXED,
                  tokenize='unicode61'
                )
                """
            )

    def create_kb(self, name: str, description: str | None = None) -> dict[str, Any]:
        kb_id = str(uuid.uuid4())
        created_at = _utc_now_iso()
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO knowledge_bases(id, name, description, archived, created_at) VALUES(?,?,?,?,?)",
                (kb_id, name, description, 0, created_at),
            )
        (self._kb_dir / kb_id / "documents").mkdir(parents=True, exist_ok=True)
        (self._kb_dir / kb_id / "uploads").mkdir(parents=True, exist_ok=True)
        return {
            "id": kb_id,
            "name": name,
            "description": description,
            "archived": False,
            "created_at": created_at,
        }

    def list_kbs(self, include_archived: bool = False) -> list[dict[str, Any]]:
        with self._connect() as conn:
            if include_archived:
                rows = conn.execute(
                    "SELECT id, name, description, archived, created_at FROM knowledge_bases ORDER BY created_at DESC"
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT id, name, description, archived, created_at FROM knowledge_bases WHERE archived=0 ORDER BY created_at DESC"
                ).fetchall()
        return [
            {
                "id": r["id"],
                "name": r["name"],
                "description": r["description"],
                "archived": bool(r["archived"]),
                "created_at": r["created_at"],
            }
            for r in rows
        ]

    def update_kb(self, kb_id: str, name: str | None, description: str | None, archived: bool | None) -> dict[str, Any]:
        with self._connect() as conn:
            current = conn.execute(
                "SELECT id, name, description, archived, created_at FROM knowledge_bases WHERE id=?",
                (kb_id,),
            ).fetchone()
            if current is None:
                raise KeyError("kb_not_found")
            next_name = name if name is not None else current["name"]
            next_desc = description if description is not None else current["description"]
            next_archived = int(archived) if archived is not None else int(current["archived"])
            conn.execute(
                "UPDATE knowledge_bases SET name=?, description=?, archived=? WHERE id=?",
                (next_name, next_desc, next_archived, kb_id),
            )
        return {
            "id": kb_id,
            "name": next_name,
            "description": next_desc,
            "archived": bool(next_archived),
            "created_at": current["created_at"],
        }

    def create_document_from_path(
        self,
        kb_id: str,
        title: str | None,
        source_type: str,
        source_uri: str,
        stored_path: Path,
        markdown_path: Path | None,
        status: str,
    ) -> dict[str, Any]:
        doc_id = str(uuid.uuid4())
        created_at = _utc_now_iso()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO kb_documents(id, kb_id, title, source_type, source_uri, stored_path, markdown_path, status, created_at)
                VALUES(?,?,?,?,?,?,?,?,?)
                """,
                (
                    doc_id,
                    kb_id,
                    title,
                    source_type,
                    source_uri,
                    str(stored_path),
                    str(markdown_path) if markdown_path else None,
                    status,
                    created_at,
                ),
            )
        return {
            "id": doc_id,
            "kb_id": kb_id,
            "title": title,
            "source_type": source_type,
            "source_uri": source_uri,
            "status": status,
            "created_at": created_at,
        }

    def list_documents(self, kb_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT id, kb_id, title, source_type, source_uri, status, created_at FROM kb_documents WHERE kb_id=? ORDER BY created_at DESC",
                (kb_id,),
            ).fetchall()
        return [
            {
                "id": r["id"],
                "kb_id": r["kb_id"],
                "title": r["title"],
                "source_type": r["source_type"],
                "source_uri": r["source_uri"],
                "status": r["status"],
                "created_at": r["created_at"],
            }
            for r in rows
        ]

    def get_document_paths(self, doc_id: str) -> dict[str, Any]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id, kb_id, stored_path, markdown_path, status, title, source_uri FROM kb_documents WHERE id=?",
                (doc_id,),
            ).fetchone()
        if row is None:
            raise KeyError("doc_not_found")
        return {
            "id": row["id"],
            "kb_id": row["kb_id"],
            "stored_path": row["stored_path"],
            "markdown_path": row["markdown_path"],
            "status": row["status"],
            "title": row["title"],
            "source_uri": row["source_uri"],
        }

    def update_document_status(self, doc_id: str, status: str) -> None:
        with self._connect() as conn:
            conn.execute("UPDATE kb_documents SET status=? WHERE id=?", (status, doc_id))

    def clear_kb_chunks(self, kb_id: str) -> None:
        with self._connect() as conn:
            chunk_ids = [
                r[0]
                for r in conn.execute(
                    "SELECT id FROM kb_chunks WHERE kb_id=?",
                    (kb_id,),
                ).fetchall()
            ]
            if chunk_ids:
                conn.execute("DELETE FROM kb_chunks WHERE kb_id=?", (kb_id,))
                conn.executemany("DELETE FROM kb_chunks_fts WHERE chunk_id=?", [(cid,) for cid in chunk_ids])

    def add_chunks(self, kb_id: str, doc_id: str, chunks: list[str]) -> int:
        created_at = _utc_now_iso()
        rows = []
        fts_rows = []
        for c in chunks:
            chunk_id = str(uuid.uuid4())
            rows.append((chunk_id, kb_id, doc_id, c, created_at))
            fts_rows.append((c, chunk_id, kb_id, doc_id))
        with self._connect() as conn:
            conn.executemany(
                "INSERT INTO kb_chunks(id, kb_id, doc_id, content, created_at) VALUES(?,?,?,?,?)",
                rows,
            )
            conn.executemany(
                "INSERT INTO kb_chunks_fts(content, chunk_id, kb_id, doc_id) VALUES(?,?,?,?)",
                fts_rows,
            )
        return len(chunks)

    def search(self, kb_ids: list[str], query: str, limit: int = 8) -> list[KBSearchHit]:
        q = (query or "").strip()
        if not q:
            return []
        with self._connect() as conn:
            candidates = conn.execute(
                """
                SELECT chunk_id, kb_id, doc_id, snippet(kb_chunks_fts, 0, '', '', ' … ', 12) AS snip, bm25(kb_chunks_fts) AS bm
                FROM kb_chunks_fts
                WHERE kb_chunks_fts MATCH ?
                ORDER BY bm
                LIMIT ?
                """,
                (q, max(limit * 10, 50)),
            ).fetchall()
            filtered = [r for r in candidates if (not kb_ids) or (r["kb_id"] in kb_ids)]
            filtered = filtered[:limit]
            doc_ids = list({r["doc_id"] for r in filtered})
            doc_map: dict[str, dict[str, Any]] = {}
            if doc_ids:
                placeholders = ",".join(["?"] * len(doc_ids))
                for dr in conn.execute(
                    f"SELECT id, title, source_uri FROM kb_documents WHERE id IN ({placeholders})",
                    doc_ids,
                ).fetchall():
                    doc_map[dr["id"]] = {"title": dr["title"], "source_uri": dr["source_uri"]}

        hits: list[KBSearchHit] = []
        for r in filtered:
            bm = float(r["bm"])
            score = 1.0 / (1.0 + max(bm, 0.0))
            doc_meta = doc_map.get(r["doc_id"], {})
            hits.append(
                KBSearchHit(
                    chunk_id=r["chunk_id"],
                    kb_id=r["kb_id"],
                    doc_id=r["doc_id"],
                    doc_title=str(doc_meta.get("title") or ""),
                    source_uri=str(doc_meta.get("source_uri") or ""),
                    snippet=str(r["snip"] or ""),
                    score=score,
                )
            )
        return hits

    def kb_doc_dir(self, kb_id: str) -> Path:
        d = self._kb_dir / kb_id / "documents"
        d.mkdir(parents=True, exist_ok=True)
        return d

    def kb_upload_dir(self, kb_id: str) -> Path:
        d = self._kb_dir / kb_id / "uploads"
        d.mkdir(parents=True, exist_ok=True)
        return d

    def store_upload_file(self, kb_id: str, filename: str, content: bytes) -> Path:
        safe = _safe_filename(filename)
        dst = self.kb_upload_dir(kb_id) / safe
        dst.write_bytes(content)
        return dst

    def store_url_markdown(self, kb_id: str, title: str, url: str, markdown: str) -> Path:
        safe = _safe_filename(f"{title}.md")
        dst = self.kb_doc_dir(kb_id) / safe
        dst.write_text(markdown, encoding="utf-8")
        return dst

