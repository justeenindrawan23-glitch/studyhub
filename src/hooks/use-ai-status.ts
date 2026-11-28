"use client";
import { useEffect, useState } from "react";

export function useAiStatus() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setEnabled(Boolean(d.aiEnabled)))
      .catch(() => setEnabled(false));
  }, []);
  return enabled;
}
