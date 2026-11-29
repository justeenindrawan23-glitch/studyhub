"use client";
import { db, newId, now, type Chat, type ChatMode, type Chunk, type Message } from "@/lib/db";
import { getSubject, getTerm, type SubjectId, type TermId } from "@/lib/constants";
import { cosine, embedQuery } from "@/lib/embed";
import { callAi, logUsage } from "@/lib/usage";
import type { ChatRequest, ChatResponse } from "@/lib/ai/types";

const TOP_K = 4;
const MIN_SCORE = 0.8; // e5 similarity below this is usually off-topic
const CACHE_SCORE = 0.95; // "same or very similar question"
const SUMMARY_EVERY = 10;
/** Modes whose answers don't depend on the student's own text, so they can be reused. */
const CACHEABLE: ChatMode[] = ["explain", "steps", "example", "summarize"];

export const chatId = (term?: TermId, subject?: SubjectId) => (term && subject ? `chat:${term}:${subject}` : "chat:global");

export async function getOrCreateChat(term?: TermId, subject?: SubjectId): Promise<Chat> {
  const id = chatId(term, subject);
  const existing = await db.chats.get(id);
  if (existing) return existing;
  const s = subject ? getSubject(subject) : undefined;
  const chat: Chat = {
    id, termId: term, subjectId: subject, createdAt: now(), updatedAt: now(),
    title: s && term ? `${s.name} · ${getTerm(term)?.label}` : "All subjects",
    rollingSummary: "", summarizedUpTo: 0,
  };
  await db.chats.put(chat);
  return chat;
}

async function retrieve(chat: Chat, q: Float32Array | null, question: string) {
  const pool: Chunk[] = chat.termId && chat.subjectId
    ? await db.chunks.where("[termId+subjectId]").equals([chat.termId, chat.subjectId]).toArray()
    : await db.chunks.toArray();
  const scored = (q
    ? pool.filter((c) => c.embedding).map((c) => ({ c, s: cosine(q, c.embedding!) })).filter((x) => x.s >= MIN_SCORE)
    : keywordScores(pool, question)
  ).sort((a, b) => b.s - a.s).slice(0, TOP_K);
  const titles = new Map(
    (await db.resources.bulkGet([...new Set(scored.map((x) => x.c.resourceId))])).filter(Boolean).map((r) => [r!.id, r!.title]),
  );
  return scored.map(({ c }) => ({ chunk: c, title: titles.get(c.resourceId) ?? "Resource" }));
}

/** Fallback when the AI search model isn't available yet (e.g. first use offline): plain word matching. */
function keywordScores(pool: Chunk[], question: string) {
  const words = [...new Set(question.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])];
  if (!words.length) return [];
  return pool
    .map((c) => {
      const t = c.text.toLowerCase();
      const hits = words.filter((w) => t.includes(w)).length;
      return { c, s: hits / words.length };
    })
    .filter((x) => x.s >= 0.5);
}

export interface SendOptions { mode: ChatMode; deep: boolean }

export async function sendMessage(chat: Chat, question: string, opts: SendOptions) {
  const text = question.trim();
  if (!text) return;
  const userMsg: Message = { id: newId(), chatId: chat.id, createdAt: now(), role: "user", content: text, mode: opts.mode, deep: opts.deep };
  await db.messages.add(userMsg);

  // If the search model can't load (e.g. first use offline), fall back to keyword search.
  const qVec = await embedQuery(text).catch(() => null);
  const scope = chat.id;

  // 1) Answer cache: same or very similar question in this chat scope and mode = no AI call.
  if (qVec && CACHEABLE.includes(opts.mode) && !opts.deep) {
    const cached = (await db.answerCache.where("scope").equals(scope).toArray())
      .filter((e) => e.mode === opts.mode)
      .map((e) => ({ e, s: cosine(qVec, e.questionEmbedding) }))
      .sort((a, b) => b.s - a.s)[0];
    if (cached && cached.s >= CACHE_SCORE) {
      await db.answerCache.update(cached.e.id, { hits: cached.e.hits + 1 });
      await addAssistant(chat, cached.e.answer, { cached: true, mode: opts.mode });
      return;
    }
  }

  // 2) RAG: only the top few chunks of YOUR resources are sent.
  const hits = await retrieve(chat, qVec, text);
  const history = await recentTurns(chat.id, userMsg.id);
  const res = await callAi<ChatResponse>("/api/chat", {
    action: "answer", mode: opts.mode, deep: opts.deep, expand: false,
    subject: chat.title, question: text, summary: chat.rollingSummary, history,
    sources: hits.map((h, i) => ({ n: i + 1, title: h.title, page: h.chunk.page, text: h.chunk.text })),
  } satisfies ChatRequest);
  await logUsage(res.usage, "chat");

  const msg = await addAssistant(chat, res.text, { mode: opts.mode, deep: opts.deep, sourceChunkIds: hits.map((h) => h.chunk.id), usage: res.usage });
  if (qVec && CACHEABLE.includes(opts.mode) && !res.refused && res.text) {
    await db.answerCache.add({ id: newId(), scope, mode: opts.mode, question: text, questionEmbedding: qVec, answer: msg.content, hits: 0, createdAt: now() });
  }
  await maybeSummarize(chat);
}

/** "Explain more": expands one answer, with a larger (still capped) max_tokens. */
export async function explainMore(chat: Chat, answer: Message) {
  const all = await db.messages.where("chatId").equals(chat.id).sortBy("createdAt");
  const i = all.findIndex((m) => m.id === answer.id);
  const question = [...all.slice(0, i)].reverse().find((m) => m.role === "user");
  const sources = (await db.chunks.bulkGet(answer.sourceChunkIds ?? [])).filter(Boolean) as Chunk[];
  const res = await callAi<ChatResponse>("/api/chat", {
    action: "answer", mode: answer.mode ?? "explain", deep: !!answer.deep, expand: true,
    subject: chat.title, question: question?.content ?? "", summary: chat.rollingSummary,
    history: [
      ...(question ? [{ role: "user" as const, content: question.content }] : []),
      { role: "assistant" as const, content: answer.content },
    ],
    sources: sources.map((c, n) => ({ n: n + 1, title: "Source", page: c.page, text: c.text })),
  } satisfies ChatRequest);
  await logUsage(res.usage, "chat");
  await addAssistant(chat, res.text, { mode: answer.mode, deep: answer.deep, sourceChunkIds: answer.sourceChunkIds, usage: res.usage, expandedFromId: answer.id });
}

async function addAssistant(
  chat: Chat, raw: string,
  o: { cached?: boolean; mode?: ChatMode; deep?: boolean; sourceChunkIds?: string[]; usage?: ChatResponse["usage"]; expandedFromId?: string },
) {
  const general = raw.trimStart().startsWith("[GENERAL]");
  const msg: Message = {
    id: newId(), chatId: chat.id, createdAt: now(), role: "assistant",
    content: raw.replace(/^\s*\[GENERAL\]\s*/, ""),
    mode: o.mode, deep: o.deep, sourceChunkIds: o.sourceChunkIds, fromGeneralKnowledge: general,
    inputTokens: o.usage?.inputTokens ?? 0, outputTokens: o.usage?.outputTokens ?? 0, cachedTokens: o.usage?.cachedTokens ?? 0,
    expandedFromId: o.expandedFromId, fromCache: o.cached,
  };
  await db.messages.add(msg);
  await db.chats.update(chat.id, { updatedAt: now() });
  return msg;
}

/** Last 4 messages before the new question (the rest lives in the rolling summary). */
async function recentTurns(id: string, excludeId: string) {
  const all = await db.messages.where("chatId").equals(id).sortBy("createdAt");
  return all.filter((m) => m.id !== excludeId).slice(-4).map((m) => ({ role: m.role, content: m.content }));
}

/** Every ~10 messages, fold older messages into a short rolling summary (one cheap call). */
async function maybeSummarize(chat: Chat) {
  const fresh = (await db.chats.get(chat.id))!;
  const all = await db.messages.where("chatId").equals(chat.id).sortBy("createdAt");
  const foldable = all.length - 4; // the last 4 are always sent as-is
  if (foldable - fresh.summarizedUpTo < SUMMARY_EVERY) return;
  const slice = all.slice(fresh.summarizedUpTo, foldable).map((m) => ({ role: m.role, content: m.content }));
  try {
    const res = await callAi<ChatResponse>("/api/chat", {
      action: "summarize-history", mode: "explain", deep: false, expand: false,
      subject: chat.title, question: "", sources: [], summary: fresh.rollingSummary, history: slice,
    } satisfies ChatRequest);
    await logUsage(res.usage, "rolling-summary");
    await db.chats.update(chat.id, { rollingSummary: res.text, summarizedUpTo: foldable });
  } catch {
    // Not critical: try again after the next message.
  }
}

export async function clearChat(chat: Chat) {
  await db.transaction("rw", db.messages, db.chats, async () => {
    await db.messages.where("chatId").equals(chat.id).delete();
    await db.chats.update(chat.id, { rollingSummary: "", summarizedUpTo: 0 });
  });
}
