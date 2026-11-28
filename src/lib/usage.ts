"use client";
import { db, getSetting, newId, type UsageEntry } from "@/lib/db";
import type { Usage } from "@/lib/ai/types";

export const DEFAULT_DAILY_BUDGET = 50_000;
export const WARN_AT = 0.8;

/** Local date in the device's time zone, e.g. 2026-11-29. */
export const today = (d = new Date()) => d.toLocaleDateString("en-CA");

export async function logUsage(u: Usage, feature: UsageEntry["feature"]) {
  await db.usage.add({ id: newId(), date: today(), at: Date.now(), feature, ...u });
}

export const totalOf = (rows: UsageEntry[]) => rows.reduce((s, r) => s + r.inputTokens + r.outputTokens, 0);

export async function usageToday() {
  return totalOf(await db.usage.where("date").equals(today()).toArray());
}

export async function usageThisWeek() {
  const since = new Date();
  since.setDate(since.getDate() - 6);
  return totalOf(await db.usage.where("date").aboveOrEqual(today(since)).toArray());
}

export const getBudget = () => getSetting("dailyTokenBudget", DEFAULT_DAILY_BUDGET);

export class BudgetError extends Error {
  constructor() {
    super("You've reached today's AI budget. Raise it in Settings or try again tomorrow.");
  }
}

export async function assertBudget() {
  const [used, budget] = await Promise.all([usageToday(), getBudget()]);
  if (budget > 0 && used >= budget) throw new BudgetError();
}

/** Calls a StudyHub AI route with the optional passcode and friendly errors. */
export async function callAi<T>(path: string, body: unknown): Promise<T> {
  await assertBudget();
  const passcode = await getSetting("passcode", "");
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...(passcode ? { "x-studyhub-passcode": String(passcode) } : {}) },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const { error } = await res.json().catch(() => ({ error: "server_error" }));
    throw new Error(
      {
        no_key: "AI is off: add your API key first (see Settings).",
        bad_key: "Your API key was rejected. Check it in Vercel settings.",
        bad_passcode: "Wrong app passcode. Enter it in Settings.",
        rate_limited: "Too many requests right now. Wait a minute and try again.",
      }[error as string] ?? "The AI couldn't answer. Check your internet and try again.",
    );
  }
  return res.json();
}
