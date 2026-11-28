"use client";
import { useTheme } from "next-themes";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AiKeyNotice } from "@/components/ai-key-notice";
import { useAiStatus } from "@/hooks/use-ai-status";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const ai = useAiStatus();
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
      <Card className="space-y-2">
        <p className="font-semibold">AI</p>
        <p className="text-sm text-muted-foreground">
          Status: {ai === null ? "checking…" : ai ? "connected" : "no API key"}
        </p>
        <AiKeyNotice />
      </Card>
      <p className="text-xs text-muted-foreground">Token budget, usage meter and backup arrive in step 6.</p>
    </div>
  );
}
