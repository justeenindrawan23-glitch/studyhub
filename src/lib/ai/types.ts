import type { ChatMode } from "@/lib/db";

export interface ChatSource { n: number; title: string; page?: number; text: string }
export interface ChatTurn { role: "user" | "assistant"; content: string }

export interface ChatRequest {
  action: "answer" | "summarize-history";
  mode: ChatMode;
  deep: boolean;
  /** "Explain more": expand the previous answer instead of a fresh short one. */
  expand: boolean;
  subject: string; // e.g. "Chemistry · Grade 10 Sem 1" or "All subjects"
  question: string;
  sources: ChatSource[];
  summary: string;
  history: ChatTurn[]; // last 4 messages only
}

export interface Usage { model: string; inputTokens: number; outputTokens: number; cachedTokens: number }
export interface ChatResponse { text: string; usage: Usage; refused?: boolean }
