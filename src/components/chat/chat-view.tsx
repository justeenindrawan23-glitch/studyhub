"use client";
import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Brain, Loader2, RotateCcw, Send, Globe, BookMarked, Zap } from "lucide-react";
import { db, type Chat, type ChatMode, type Message } from "@/lib/db";
import type { SubjectId, TermId } from "@/lib/constants";
import { clearChat, explainMore, getOrCreateChat, sendMessage } from "@/lib/chat";
import { useAiStatus } from "@/hooks/use-ai-status";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/markdown";
import { AiKeyNotice } from "@/components/ai-key-notice";
import { UsageMeter } from "./usage-meter";
import { cn } from "@/lib/utils";

const MODES: { id: ChatMode; label: string }[] = [
  { id: "explain", label: "Explain simply" },
  { id: "steps", label: "Step by step" },
  { id: "example", label: "Give example" },
  { id: "quiz", label: "Quiz me" },
  { id: "summarize", label: "Summarize" },
  { id: "check", label: "Check my answer" },
];

export function ChatView({ term, subject, color }: { term?: TermId; subject?: SubjectId; color?: string }) {
  const ai = useAiStatus();
  const [chat, setChat] = useState<Chat | null>(null);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<ChatMode>("explain");
  const [deep, setDeep] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { getOrCreateChat(term, subject).then(setChat); }, [term, subject]);
  const messages = useLiveQuery(
    () => (chat ? db.messages.where("chatId").equals(chat.id).sortBy("createdAt") : []),
    [chat?.id],
  );
  const hasResources = useLiveQuery(
    () => (term && subject ? db.chunks.where("[termId+subjectId]").equals([term, subject]).count() : db.chunks.count()),
    [term, subject],
  );
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [messages?.length, busy]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  }

  function send() {
    if (!chat || !input.trim() || busy) return;
    const q = input;
    setInput("");
    run(() => sendMessage(chat, q, { mode, deep }));
  }

  const accent = color ?? "var(--primary)";

  return (
    <div className="flex flex-col gap-3">
      {ai === false && <AiKeyNotice />}
      <UsageMeter />
      {hasResources === 0 && (
        <p className="rounded-lg bg-muted p-2 text-xs text-muted-foreground">
          No resources indexed here yet. Answers will come from general knowledge until you add some.
        </p>
      )}

      <div className="space-y-3">
        {messages?.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">Ask anything. Answers use your own resources first.</p>
        )}
        {messages?.map((m) => (
          <Bubble key={m.id} m={m} accent={accent} onMore={chat && !busy && ai ? () => run(() => explainMore(chat, m)) : undefined} />
        ))}
        {busy && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Thinking…</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div ref={end} />
      </div>

      <div className="sticky bottom-20 space-y-2 rounded-xl border border-border bg-card p-2 shadow-sm">
        <div className="-mx-2 flex gap-1.5 overflow-x-auto px-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={cn("shrink-0 rounded-full border px-3 py-1 text-xs", mode === m.id ? "text-white" : "border-border")}
              style={mode === m.id ? { backgroundColor: accent, borderColor: accent } : undefined}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder={mode === "check" ? "Paste the question and your answer" : "Ask in English or Bahasa Indonesia"}
            rows={1}
            className="max-h-32 min-h-10 flex-1 resize-none rounded-lg bg-muted px-3 py-2 text-sm outline-none"
          />
          <Button size="icon" onClick={send} disabled={busy || !input.trim() || ai === false} style={{ backgroundColor: accent }} className="text-white" aria-label="Send">
            <Send className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex items-center justify-between">
          <button
            onClick={() => setDeep((d) => !d)}
            className={cn("flex items-center gap-1 rounded-full px-2 py-1 text-xs", deep ? "bg-purple-600 text-white" : "text-muted-foreground")}
          >
            <Brain className="h-3.5 w-3.5" /> Deep think {deep ? "on (uses more tokens)" : "off"}
          </button>
          {messages && messages.length > 0 && (
            confirmClear ? (
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setConfirmClear(false)}>Keep</Button>
                <Button size="sm" variant="ghost" className="text-red-600" onClick={() => { if (chat) clearChat(chat); setConfirmClear(false); }}>Clear chat</Button>
              </span>
            ) : (
              <button onClick={() => setConfirmClear(true)} className="flex items-center gap-1 text-xs text-muted-foreground"><RotateCcw className="h-3.5 w-3.5" /> New chat</button>
            )
          )}
        </div>
      </div>
    </div>
  );
}

function Bubble({ m, accent, onMore }: { m: Message; accent: string; onMore?: () => void }) {
  const sources = useLiveQuery(async () => {
    if (!m.sourceChunkIds?.length) return [];
    const chunks = (await db.chunks.bulkGet(m.sourceChunkIds)).filter(Boolean);
    const res = await db.resources.bulkGet([...new Set(chunks.map((c) => c!.resourceId))]);
    return chunks.map((c, i) => ({ n: i + 1, title: res.find((r) => r?.id === c!.resourceId)?.title ?? "Resource", page: c!.page }));
  }, [m.id]);

  if (m.role === "user") {
    return (
      <div className="ml-10 rounded-2xl rounded-br-sm px-3 py-2 text-sm text-white" style={{ backgroundColor: accent }}>
        <p className="whitespace-pre-wrap">{m.content}</p>
      </div>
    );
  }
  return (
    <div className="mr-4 space-y-2 rounded-2xl rounded-bl-sm border border-border bg-card px-3 py-2">
      <div className="flex flex-wrap gap-1 text-[10px]">
        {m.fromGeneralKnowledge ? (
          <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-amber-900 dark:bg-amber-900 dark:text-amber-100"><Globe className="h-3 w-3" /> General knowledge, not from your resources</span>
        ) : sources && sources.length > 0 ? (
          <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100"><BookMarked className="h-3 w-3" /> From your resources</span>
        ) : null}
        {m.fromCache && <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5"><Zap className="h-3 w-3" /> Saved answer, 0 tokens</span>}
        {m.deep && <span className="rounded-full bg-purple-100 px-2 py-0.5 text-purple-900 dark:bg-purple-900 dark:text-purple-100">Deep think</span>}
      </div>
      <Markdown>{m.content}</Markdown>
      {sources && sources.length > 0 && !m.fromGeneralKnowledge && (
        <p className="text-[11px] text-muted-foreground">
          {sources.map((s) => `[${s.n}] ${s.title}${s.page ? ` p.${s.page}` : ""}`).join(" · ")}
        </p>
      )}
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{m.fromCache ? "" : `${(m.inputTokens ?? 0) + (m.outputTokens ?? 0)} tokens`}</span>
        {onMore && !m.expandedFromId && <button onClick={onMore} className="font-medium" style={{ color: accent }}>Explain more</button>}
      </div>
    </div>
  );
}
