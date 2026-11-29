"use client";
import Link from "next/link";
import { useUsage } from "@/hooks/use-usage";
import { cn } from "@/lib/utils";

const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));

export function UsageMeter() {
  const u = useUsage();
  return (
    <Link href="/settings" className="block space-y-1" aria-label="Token usage">
      <div className="flex justify-between text-[11px] text-muted-foreground">
        <span>Today {fmt(u.today)} / {fmt(u.budget)} tokens</span>
        <span>Week {fmt(u.week)}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full", u.over ? "bg-red-600" : u.warn ? "bg-amber-500" : "bg-primary")}
          style={{ width: `${Math.min(100, u.ratio * 100)}%` }}
        />
      </div>
      {u.warn && !u.over && <p className="text-[11px] text-amber-600">You&apos;ve used 80% of today&apos;s AI budget.</p>}
      {u.over && <p className="text-[11px] text-red-600">Today&apos;s AI budget is used up. Saved answers still work.</p>}
    </Link>
  );
}
