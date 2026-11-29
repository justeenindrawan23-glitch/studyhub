import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";

// Cheapest capable model by default; a stronger one only when "Deep think" is on.
export const FAST_MODEL = process.env.STUDYHUB_FAST_MODEL || "claude-haiku-5-5";
export const DEEP_MODEL = process.env.STUDYHUB_DEEP_MODEL || "claude-sonnet-5-5";

let client: Anthropic | null = null;
export function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  client ??= new Anthropic();
  return client;
}

/**
 * The app has no login, so if STUDYHUB_PASSCODE is set, every AI request must carry it.
 * This stops strangers who find your Vercel link from spending your API credit.
 */
export function guard(req: Request): NextResponse | null {
  if (!getClient()) return NextResponse.json({ error: "no_key" }, { status: 503 });
  const code = process.env.STUDYHUB_PASSCODE;
  if (code && req.headers.get("x-studyhub-passcode") !== code) {
    return NextResponse.json({ error: "bad_passcode" }, { status: 401 });
  }
  return null;
}

export function usageOf(model: string, u: Anthropic.Usage) {
  return {
    model,
    inputTokens: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
    outputTokens: u.output_tokens ?? 0,
    cachedTokens: u.cache_read_input_tokens ?? 0,
  };
}

export function textOf(content: Anthropic.ContentBlock[]) {
  return content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("").trim();
}

export function errorResponse(e: unknown) {
  if (e instanceof Anthropic.AuthenticationError) return NextResponse.json({ error: "bad_key" }, { status: 401 });
  if (e instanceof Anthropic.RateLimitError) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  if (e instanceof Anthropic.APIError) return NextResponse.json({ error: "api_error", detail: e.message }, { status: 502 });
  return NextResponse.json({ error: "server_error" }, { status: 500 });
}

/** Never trust sizes from the browser: cap everything so one request can't get expensive. */
export const clip = (s: unknown, max: number) => (typeof s === "string" ? s.slice(0, max) : "");
