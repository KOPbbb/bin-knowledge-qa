import type { Message } from "@langchain/langgraph-sdk";

import type { KBSearchHit } from "./types";

export type KBRetrievalMode = "kb_only" | "kb_plus_web" | "model_only";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getRecordProp(
  value: unknown,
  key: string,
): Record<string, unknown> | undefined {
  if (!isRecord(value)) return undefined;
  const v = Reflect.get(value, key);
  return isRecord(v) ? v : undefined;
}

function getArrayProp(value: unknown, key: string): unknown[] | undefined {
  if (!isRecord(value)) return undefined;
  const v = Reflect.get(value, key);
  return Array.isArray(v) ? v : undefined;
}

function getStringArrayProp(value: unknown, key: string): string[] | undefined {
  const v = getArrayProp(value, key);
  if (!v) return undefined;
  const strings = v.filter((x): x is string => typeof x === "string");
  return strings.length === v.length ? strings : undefined;
}

export function extractLatestCitations(messages: Message[]): {
  hits: KBSearchHit[];
  kb_ids: string[];
  retrieval_mode: KBRetrievalMode | undefined;
} {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (!msg) continue;
    if (msg.type !== "ai") continue;

    const additional = getRecordProp(msg, "additional_kwargs");
    const citationsRaw = additional
      ? getArrayProp(additional, "citations")
      : [];
    const kbSelection = additional
      ? getRecordProp(additional, "kb_selection")
      : undefined;

    const hits = Array.isArray(citationsRaw)
      ? (citationsRaw.filter(isRecord) as unknown as KBSearchHit[])
      : [];
    const kb_ids = kbSelection
      ? (getStringArrayProp(kbSelection, "kb_ids") ?? [])
      : [];
    const retrievalModeValue = kbSelection
      ? Reflect.get(kbSelection, "retrieval_mode")
      : undefined;
    const retrieval_mode =
      retrievalModeValue === "kb_only" ||
      retrievalModeValue === "kb_plus_web" ||
      retrievalModeValue === "model_only"
        ? (retrievalModeValue as KBRetrievalMode)
        : undefined;

    if (hits.length > 0 || kb_ids.length > 0) {
      return { hits, kb_ids, retrieval_mode };
    }
  }
  return { hits: [], kb_ids: [], retrieval_mode: undefined };
}
