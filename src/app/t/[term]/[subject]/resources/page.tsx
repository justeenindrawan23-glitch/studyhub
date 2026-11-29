"use client";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus, Search } from "lucide-react";
import { db } from "@/lib/db";
import { getSubject, type SubjectId, type TermId } from "@/lib/constants";
import { matchResource, processResource } from "@/lib/resources";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AddResource } from "@/components/resources/add-resource";
import { ResourceRow } from "@/components/resources/resource-row";
import { cn } from "@/lib/utils";

export default function ResourcesPage() {
  const { term, subject } = useParams<{ term: TermId; subject: SubjectId }>();
  const color = getSubject(subject)!.color;
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState("");
  const [chapter, setChapter] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [progress, setProgress] = useState<Record<string, string>>({});

  const items = useLiveQuery(
    () => db.resources.where("[termId+subjectId]").equals([term, subject]).reverse().sortBy("updatedAt"),
    [term, subject],
  );

  // Finish any reading/indexing that was interrupted (e.g. the tab was closed). Each file is processed once.
  useEffect(() => {
    items?.filter((r) => r.status === "pending" || r.status === "extracted").forEach((r) =>
      processResource(r.id, (m) => setProgress((p) => ({ ...p, [r.id]: m }))),
    );
  }, [items]);

  const chapters = useMemo(() => [...new Set((items ?? []).map((r) => r.chapter).filter(Boolean) as string[])].sort(), [items]);
  const tags = useMemo(() => [...new Set((items ?? []).flatMap((r) => r.tags))].sort(), [items]);

  const shown = (items ?? [])
    .filter((r) => (!chapter || r.chapter === chapter) && (!tag || r.tags.includes(tag)))
    .map((r) => ({ r, m: matchResource(r, q) }))
    .filter((x) => x.m.hit);

  // Group by chapter so the list reads like a table of contents.
  const groups = new Map<string, typeof shown>();
  for (const x of shown) {
    const k = x.r.chapter || "No chapter";
    groups.set(k, [...(groups.get(k) ?? []), x]);
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search titles and file text" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Button onClick={() => setAdding(true)} style={{ backgroundColor: color }} className="text-white"><Plus className="h-4 w-4" /> Add</Button>
      </div>

      {adding && <AddResource termId={term} subjectId={subject} chapters={chapters} onClose={() => setAdding(false)} />}

      {(chapters.length > 0 || tags.length > 0) && (
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
          {chapters.map((c) => (
            <Chip key={c} active={chapter === c} onClick={() => setChapter(chapter === c ? null : c)}>{c}</Chip>
          ))}
          {tags.map((t) => (
            <Chip key={t} active={tag === t} onClick={() => setTag(tag === t ? null : t)}>#{t}</Chip>
          ))}
        </div>
      )}

      {items && items.length === 0 && !adding && (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No resources yet. Tap <b>Add</b> to upload a PDF, photo, slides, a link or some text.
        </div>
      )}
      {items && items.length > 0 && shown.length === 0 && <p className="text-sm text-muted-foreground">Nothing matches.</p>}

      {[...groups.entries()].map(([name, list]) => (
        <section key={name} className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{name}</h2>
          {list.map(({ r, m }) => (
            <ResourceRow
              key={r.id}
              r={r}
              color={color}
              snippet={m.snippet}
              progress={progress[r.id]}
              href={`/t/${term}/${subject}/resources/view?id=${r.id}`}
            />
          ))}
        </section>
      ))}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn("shrink-0 rounded-full border px-3 py-1 text-xs", active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card")}
    >
      {children}
    </button>
  );
}
