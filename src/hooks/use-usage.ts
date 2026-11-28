"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { DEFAULT_DAILY_BUDGET, WARN_AT, today, totalOf } from "@/lib/usage";

export function useUsage() {
  const since = new Date();
  since.setDate(since.getDate() - 6);
  const week = useLiveQuery(() => db.usage.where("date").aboveOrEqual(today(since)).toArray(), []);
  const budgetRow = useLiveQuery(() => db.settings.get("dailyTokenBudget"), []);
  const budget = (budgetRow?.value as number | undefined) ?? DEFAULT_DAILY_BUDGET;
  const todayRows = (week ?? []).filter((r) => r.date === today());
  const used = totalOf(todayRows);
  const ratio = budget > 0 ? used / budget : 0;
  return { today: used, week: totalOf(week ?? []), budget, ratio, warn: ratio >= WARN_AT, over: budget > 0 && used >= budget };
}
