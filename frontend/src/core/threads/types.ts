import type { Message, Thread } from "@langchain/langgraph-sdk";

import type { Todo } from "../todos";

export interface AgentThreadState extends Record<string, unknown> {
  title: string;
  messages: Message[];
  artifacts: string[];
  todos?: Todo[];
  citations?: Array<{
    chunk_id: string;
    kb_id: string;
    doc_id: string;
    doc_title: string;
    source_uri: string;
    snippet: string;
    score: number;
  }>;
  kb_selection?: {
    kb_ids: string[];
    retrieval_mode: "kb_only" | "kb_plus_web" | "model_only";
  };
}

export interface AgentThread extends Thread<AgentThreadState> {}

export interface AgentThreadContext extends Record<string, unknown> {
  thread_id: string;
  model_name: string | undefined;
  thinking_enabled: boolean;
  is_plan_mode: boolean;
  subagent_enabled: boolean;
  reasoning_effort?: "minimal" | "low" | "medium" | "high";
  agent_name?: string;
}
