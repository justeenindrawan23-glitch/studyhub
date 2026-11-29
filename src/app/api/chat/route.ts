import { NextResponse } from "next/server";
import type Anthropic from "@anthropic-ai/sdk";
import { DEEP_MODEL, FAST_MODEL, clip, errorResponse, getClient, guard, textOf, usageOf } from "@/lib/ai/server";
import { EXPAND_PROMPT, HISTORY_SUMMARY_PROMPT, MAX_TOKENS, MODE_PROMPTS, SYSTEM_PROMPT } from "@/lib/ai/prompts";
import type { ChatRequest, ChatResponse } from "@/lib/ai/types";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  const client = getClient()!;
  const body = (await req.json()) as ChatRequest;

  try {
    if (body.action === "summarize-history") return NextResponse.json(await summarizeHistory(client, body));
    return NextResponse.json(await answer(client, body));
  } catch (e) {
    return errorResponse(e);
  }
}

async function answer(client: Anthropic, b: ChatRequest): Promise<ChatResponse> {
  const mode = b.mode in MODE_PROMPTS ? b.mode : "explain";
  const sources = (b.sources ?? []).slice(0, 5).map((s, i) =>
    `[${i + 1}] ${clip(s.title, 120)}${s.page ? ` (p.${s.page})` : ""}\n${clip(s.text, 2400)}`,
  );
  const history = (b.history ?? []).slice(-4).map((m) => ({
    role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
    content: clip(m.content, 2000) || "…",
  }));

  // Everything that changes per question goes in the final user turn, after the cached prefix.
  const context = [
    `SUBJECT: ${clip(b.subject, 80)}`,
    b.summary ? `EARLIER IN THIS CHAT: ${clip(b.summary, 1200)}` : "",
    sources.length ? `SOURCES:\n${sources.join("\n\n")}` : "SOURCES: none found in the student's resources.",
    `MODE: ${b.expand ? EXPAND_PROMPT : MODE_PROMPTS[mode]}`,
    `QUESTION: ${clip(b.question, 2000)}`,
  ].filter(Boolean).join("\n\n");

  const messages: Anthropic.MessageParam[] = [...history, { role: "user", content: context }];
  // The API needs the first message to be from the user and roles to alternate.
  while (messages.length > 1 && messages[0].role !== "user") messages.shift();

  const system: Anthropic.TextBlockParam[] = [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }];

  if (b.deep) {
    const res = await client.beta.messages.create({
      model: DEEP_MODEL,
      max_tokens: b.expand ? MAX_TOKENS.deepExpand : MAX_TOKENS.deepShort,
      system,
      messages,
      output_config: { effort: "medium" },
      // If the deep model declines for safety reasons, retry on a safe default model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    } as Anthropic.Beta.MessageCreateParamsNonStreaming);
    return {
      text: textOf(res.content as Anthropic.ContentBlock[]),
      usage: usageOf(DEEP_MODEL, res.usage as Anthropic.Usage),
      refused: res.stop_reason === "refusal",
    };
  }

  const res = await client.messages.create({
    model: FAST_MODEL,
    max_tokens: b.expand ? MAX_TOKENS.expand : MAX_TOKENS.short,
    system,
    messages,
    // Cheapest setting: no thinking, low effort. Answers are short by design.
    thinking: { type: "disabled" },
    output_config: { effort: "low" },
  });
  return { text: textOf(res.content), usage: usageOf(FAST_MODEL, res.usage), refused: res.stop_reason === "refusal" };
}

async function summarizeHistory(client: Anthropic, b: ChatRequest): Promise<ChatResponse> {
  const transcript = (b.history ?? []).slice(-12).map((m) => `${m.role === "user" ? "Student" : "Tutor"}: ${clip(m.content, 800)}`).join("\n");
  const res = await client.messages.create({
    model: FAST_MODEL,
    max_tokens: MAX_TOKENS.historySummary,
    thinking: { type: "disabled" },
    output_config: { effort: "low" },
    messages: [{
      role: "user",
      content: `${HISTORY_SUMMARY_PROMPT}\n\nCURRENT SUMMARY: ${clip(b.summary, 1200) || "(none)"}\n\nNEW MESSAGES:\n${transcript}`,
    }],
  });
  return { text: textOf(res.content), usage: usageOf(FAST_MODEL, res.usage) };
}
