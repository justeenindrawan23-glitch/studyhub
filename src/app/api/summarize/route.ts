import { NextResponse } from "next/server";
import { FAST_MODEL, clip, errorResponse, getClient, guard, textOf, usageOf } from "@/lib/ai/server";
import { MAX_TOKENS, RESOURCE_SUMMARY_PROMPT } from "@/lib/ai/prompts";

export const runtime = "nodejs";

/** One-time summary of a resource. The browser sends an even sample of its chunks (≈4k tokens max), never the whole file. */
export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  const { title, excerpts } = (await req.json()) as { title: string; excerpts: string[] };
  const text = (excerpts ?? []).slice(0, 12).map((e) => clip(e, 2000)).join("\n…\n").slice(0, 16000);
  try {
    const res = await getClient()!.messages.create({
      model: FAST_MODEL,
      max_tokens: MAX_TOKENS.resourceSummary,
      thinking: { type: "disabled" },
      output_config: { effort: "low" },
      messages: [{ role: "user", content: `${RESOURCE_SUMMARY_PROMPT}\n\nTITLE: ${clip(title, 200)}\n\nMATERIAL:\n${text}` }],
    });
    return NextResponse.json({ text: textOf(res.content), usage: usageOf(FAST_MODEL, res.usage) });
  } catch (e) {
    return errorResponse(e);
  }
}
