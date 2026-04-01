# BIN — Knowledge Q&A Workspace

BIN is an agent workspace for knowledge-aware Q&A.

It focuses on a practical product loop:

- Knowledge base import (files / URLs)
- Indexing and search
- Multi-turn chat with traceable citations
- Extensible skills/tools and runnable artifacts

## What’s Included

- **KB Management**: `/workspace/knowledge-bases`
- **Chat with RAG**: select knowledge bases in chat and get citations per reply
- **Settings (MVP)**: `/workspace/settings` (workspace id / admin token)

## Quick Start (Local)

### Prerequisites

- Python 3.12+
- Node.js (for frontend)

### Backend (Gateway + LangGraph)

The backend expects a `config.yaml` in the project root (`deer-flow/config.yaml`).

If you don’t want to configure any model provider yet, you can still run the frontend in mock mode (see below).

### Frontend (Dev)

```bash
cd deer-flow/frontend
pnpm install
pnpm run dev
```

Open: `http://localhost:3000`

## Running Without API Keys

You can browse the UI and use the mock APIs without configuring any LLM provider.

- Use `/mock/api/*` routes for demo data.
- To enable real Q&A, configure at least one model in `config.yaml` and set the corresponding API key via environment variables.

## Repo Notes

- Secrets are intentionally excluded from git: `.env`, `config.yaml` are ignored.
- For interview notes: see `面试讲解_智能知识问答系统.md` in repository root.

