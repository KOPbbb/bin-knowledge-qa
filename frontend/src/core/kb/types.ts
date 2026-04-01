export type KnowledgeBase = {
  id: string;
  name: string;
  description?: string | null;
  archived: boolean;
  created_at: string;
};

export type KBDocument = {
  id: string;
  kb_id: string;
  title?: string | null;
  source_type: "upload" | "url";
  source_uri: string;
  status: "uploaded" | "parsing" | "indexed" | "failed";
  created_at: string;
};

export type KBSearchHit = {
  chunk_id: string;
  kb_id: string;
  doc_id: string;
  doc_title: string;
  source_uri: string;
  snippet: string;
  score: number;
};

export type KBSearchResponse = {
  hits: KBSearchHit[];
  kb_context: string;
};

