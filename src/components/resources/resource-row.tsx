"use client";
import Link from "next/link";
import { Loader2, AlertTriangle } from "lucide-react";
import type { Resource } from "@/lib/db";
import { TypeIcon, TYPE_LABEL } from "./type-icon";

export function ResourceRow({ r, href, snippet, color, progress }: { r: Resource; href: string; snippet?: string; color: string; progress?: string }) {
  return (
    <Link href={href} className="flex gap-3 rounded-xl border border-border bg-card p-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}1f`, color }}>
        <TypeIcon type={r.type} className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{r.title}</span>
        <span className="block text-xs text-muted-foreground">
          {TYPE_LABEL[r.type]}{r.chapter ? ` · ${r.chapter}` : ""}{r.tags.length ? ` · #${r.tags.join(" #")}` : ""}
        </span>
        {r.status === "pending" && (
          <span className="mt-1 flex items-center gap-1 text-xs text-primary"><Loader2 className="h-3 w-3 animate-spin" /> {progress ?? "Reading text…"}</span>
        )}
        {r.status === "extracted" && progress && (
          <span className="mt-1 flex items-center gap-1 text-xs text-primary"><Loader2 className="h-3 w-3 animate-spin" /> {progress}</span>
        )}
        {r.status === "failed" && (
          <span className="mt-1 flex items-center gap-1 text-xs text-red-600"><AlertTriangle className="h-3 w-3" /> Couldn&apos;t read text</span>
        )}
        {snippet && <span className="mt-1 block text-xs text-muted-foreground line-clamp-2">{snippet}</span>}
      </span>
    </Link>
  );
}
