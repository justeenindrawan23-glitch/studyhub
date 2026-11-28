"use client";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Search } from "lucide-react";
import { db } from "@/lib/db";
import { getSubject, getTerm } from "@/lib/constants";
import { matchResource } from "@/lib/resources";
import { Input } from "@/components/ui/input";
import { ResourceRow } from "@/components/resources/resource-row";

/** Searches every resource in every term and subject. Notes and flashcards join in step 4. */
export default function SearchPage() {
  const [q, setQ] = useState("");
  const all = useLiveQuery(() => db.resources.toArray(), []);
  const hits = q.trim().length < 2 ? [] : (all ?? []).map((r) => ({ r, m: matchResource(r, q) })).filter((x) => x.m.hit).slice(0, 50);

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">Search everything</h1>
      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input autoFocus className="pl-9" placeholder="Type at least 2 letters" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {q.trim().length >= 2 && hits.length === 0 && <p className="text-sm text-muted-foreground">No matches.</p>}
      {hits.map(({ r, m }) => {
        const s = getSubject(r.subjectId)!;
        return (
          <div key={r.id} className="space-y-1">
            <p className="text-xs text-muted-foreground">{getTerm(r.termId)?.label} · {s.name}</p>
            <ResourceRow r={r} color={s.color} snippet={m.snippet} href={`/t/${r.termId}/${r.subjectId}/resources/view?id=${r.id}`} />
          </div>
        );
      })}
    </div>
  );
}
