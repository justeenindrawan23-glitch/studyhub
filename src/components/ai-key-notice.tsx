"use client";
import { KeyRound } from "lucide-react";
import { useAiStatus } from "@/hooks/use-ai-status";

/** Shown wherever an AI feature lives, until ANTHROPIC_API_KEY is set on the server. */
export function AiKeyNotice() {
  const enabled = useAiStatus();
  if (enabled !== false) return null;
  return (
    <div className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
      <KeyRound className="h-5 w-5 shrink-0" />
      <div>
        <p className="font-semibold">Add your API key to turn on AI</p>
        <p>
          Get a key at console.anthropic.com, then set <code>ANTHROPIC_API_KEY</code> in <code>.env.local</code>{" "}
          (or in Vercel project settings) and restart. Everything else works without it.
        </p>
      </div>
    </div>
  );
}
