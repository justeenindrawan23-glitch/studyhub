"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TERMS, getTerm } from "@/lib/constants";
import { useLastTerm } from "@/hooks/use-term";
import { cn } from "@/lib/utils";

export default function HomePage() {
  const last = useLastTerm();
  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold">Welcome back</h1>
        <p className="text-sm text-muted-foreground">Pick a term to start studying.</p>
      </section>

      <Link
        href={`/t/${last}`}
        className="flex items-center justify-between rounded-xl bg-primary p-4 text-primary-foreground"
      >
        <span>
          <span className="block text-xs opacity-80">Continue</span>
          <span className="text-lg font-semibold">{getTerm(last)?.label}</span>
        </span>
        <ArrowRight className="h-5 w-5" />
      </Link>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground">All terms</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {TERMS.map((t) => (
            <Link
              key={t.id}
              href={`/t/${t.id}`}
              className={cn(
                "rounded-xl border bg-card p-4",
                t.id === last ? "border-primary ring-1 ring-primary" : "border-border",
              )}
            >
              <span className="block text-xs text-muted-foreground">Grade {t.grade}</span>
              <span className="font-semibold">Semester {t.semester}</span>
            </Link>
          ))}
        </div>
      </section>

      <p className="text-xs text-muted-foreground">
        Dashboard (streak, study time, quiz accuracy, deadlines) arrives in step 5.
      </p>
    </div>
  );
}
