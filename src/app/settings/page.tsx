"use client";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AI_FEATURES } from "@/lib/constants";
import { AiKeyNotice } from "@/components/ai-key-notice";
import { UsageMeter } from "@/components/chat/usage-meter";
import { useAiStatus } from "@/hooks/use-ai-status";
import { getSetting, setSetting } from "@/lib/db";
import { DEFAULT_DAILY_BUDGET } from "@/lib/usage";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const ai = useAiStatus();
  const [budget, setBudget] = useState("");
  const [passcode, setPasscode] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getSetting("dailyTokenBudget", DEFAULT_DAILY_BUDGET).then((b) => setBudget(String(b)));
    getSetting("passcode", "").then((p) => setPasscode(String(p)));
  }, []);

  async function save() {
    const n = Math.max(0, Math.round(Number(budget) || 0));
    await setSetting("dailyTokenBudget", n);
    await setSetting("passcode", passcode.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Settings</h1>
      <Card className="space-y-2">
        <p className="font-semibold">Theme</p>
        <div className="flex gap-2">
          {["light", "dark", "system"].map((t) => (
            <Button key={t} size="sm" variant={theme === t ? "default" : "outline"} onClick={() => setTheme(t)}>
              {t[0].toUpperCase() + t.slice(1)}
            </Button>
          ))}
        </div>
      </Card>
      {AI_FEATURES && (<Card className="space-y-3">
        <p className="font-semibold">AI</p>
        <p className="text-sm text-muted-foreground">Status: {ai === null ? "checking…" : ai ? "connected" : "no API key"}</p>
        <AiKeyNotice />
        <UsageMeter />
        <label className="block space-y-1 text-sm">
          <span>Daily token budget (0 = no limit)</span>
          <Input inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)} />
          <span className="text-xs text-muted-foreground">50,000 tokens is roughly 100 short answers. You get a warning at 80%.</span>
        </label>
        <label className="block space-y-1 text-sm">
          <span>App passcode (only if you set STUDYHUB_PASSCODE in Vercel)</span>
          <Input type="password" value={passcode} onChange={(e) => setPasscode(e.target.value)} />
        </label>
        <Button size="sm" onClick={save}>{saved ? "Saved" : "Save"}</Button>
      </Card>)}
      <p className="text-xs text-muted-foreground">Backup and more usage details arrive in step 6.</p>
    </div>
  );
}
