import type { Message } from "@langchain/langgraph-sdk";

import type { KBSearchHit } from "./types";

export type KBRetrievalMode = "kb_only" | "kb_plus_web" | "model_only";

export function extractLatestCitations(messages: Message[]): {
  hits: KBSearchHit[];
  kb_ids: string[];
  retrieval_mode: KBRetrievalMode | undefined;
} {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg: any = messages[i] as any;
    if (msg?.type !== "ai") continue;

    const additional = (msg?.additional_kwargs ?? {}) as any;
    const citations = additional?.citations;
    const kbSelection = additional?.kb_selection;

    const hits = Array.isArray(citations) ? (citations as KBSearchHit[]) : [];
    const kb_ids = Array.isArray(kbSelection?.kb_ids)
      ? (kbSelection.kb_ids as string[])
      : [];
    const retrieval_mode =
      kbSelection?.retrieval_mode === "kb_only" ||
      kbSelection?.retrieval_mode === "kb_plus_web" ||
      kbSelection?.retrieval_mode === "model_only"
        ? (kbSelection.retrieval_mode as KBRetrievalMode)
        : undefined;

    if (hits.length > 0 || kb_ids.length > 0) {
      return { hits, kb_ids, retrieval_mode };
    }
  }
  return { hits: [], kb_ids: [], retrieval_mode: undefined };
}

