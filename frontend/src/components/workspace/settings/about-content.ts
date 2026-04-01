/**
 * About BIN markdown content. Inlined to avoid raw-loader dependency
 * (Turbopack cannot resolve raw-loader for .md imports).
 */
export const aboutMarkdown = `# About BIN

BIN is an agent workspace built for knowledge-aware Q&A.

## What it does

- Import and manage knowledge bases (files / URLs)
- Index and search content for retrieval-augmented generation (RAG)
- Chat in multi-turn threads with traceable citations
- Extend capabilities via skills and tools

## Why it matters

In enterprise scenarios, answers must be reliable and auditable. BIN focuses on provenance (citations), extensibility, and production-oriented controls.
`;
