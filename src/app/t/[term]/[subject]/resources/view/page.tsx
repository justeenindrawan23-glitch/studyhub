"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, Download, ExternalLink, Pencil, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { getSubject, AI_FEATURES } from "@/lib/constants";
import { deleteResource, generateSummary, parseTags, processResource, updateResource } from "@/lib/resources";
import { Markdown } from "@/components/markdown";
import { useAiStatus } from "@/hooks/use-ai-status";
import { youtubeId } from "@/lib/extract";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PdfViewer } from "@/components/resources/pdf-viewer";
import { useBlobUrl } from "@/components/resources/blob-url";
import { TYPE_LABEL } from "@/components/resources/type-icon";
import { AiKeyNotice } from "@/components/ai-key-notice";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Viewer />
    </Suspense>
  );
}

function Viewer() {
  const { term, subject } = useParams<{ term: string; subject: string }>();
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const back = `/t/${term}/${subject}/resources`;
  const r = useLiveQuery(() => db.resources.get(id), [id]);
  const file = useLiveQuery(() => (r?.fileId ? db.files.get(r.fileId) : undefined), [r?.fileId]);
  const url = useBlobUrl(file?.blob);
  const [editing, setEditing] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [showText, setShowText] = useState(false);
  const [progress, setProgress] = useState<string>();
  const color = getSubject(subject)?.color;
  const ai = useAiStatus();
  const [sumBusy, setSumBusy] = useState(false);
  const [sumErr, setSumErr] = useState<string>();
  const [confirmRegen, setConfirmRegen] = useState(false);

  async function summarize() {
    setSumBusy(true); setSumErr(undefined); setConfirmRegen(false);
    try { await generateSummary(id); } catch (e) { setSumErr(e instanceof Error ? e.message : "Failed"); }
    finally { setSumBusy(false); }
  }

  if (r === undefined) return null;
  if (r === null || !r) return <p className="text-sm text-muted-foreground">This resource was deleted. <Link className="underline" href={back}>Back</Link></p>;

  const yt = r.type === "youtube" && r.url ? youtubeId(r.url) : null;

  return (
    <div className="space-y-4">
      <Link href={back} className="inline-flex items-center text-sm text-muted-foreground"><ChevronLeft className="h-4 w-4" /> All resources</Link>

      {editing ? (
        <EditForm
          initial={{ title: r.title, chapter: r.chapter ?? "", tags: r.tags.join(", ") }}
          onCancel={() => setEditing(false)}
          onSave={async (v) => {
            await updateResource(r.id, { title: v.title.trim() || r.title, chapter: v.chapter.trim() || undefined, tags: parseTags(v.tags) });
            setEditing(false);
          }}
        />
      ) : (
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold break-words">{r.title}</h2>
            <p className="text-xs text-muted-foreground">
              {TYPE_LABEL[r.type]}{r.chapter ? ` · ${r.chapter}` : ""}{r.tags.length ? ` · #${r.tags.join(" #")}` : ""}
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setEditing(true)} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
        </div>
      )}

      {/* Viewer */}
      {r.type === "pdf" && file && <PdfViewer blob={file.blob} />}
      {r.type === "image" && url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={r.title} className="w-full rounded-xl border border-border" />
      )}
      {yt && (
        <div className="aspect-video overflow-hidden rounded-xl border border-border">
          <iframe
            className="h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${yt}`}
            title={r.title}
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}
      {r.url && (
        <a href={r.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 break-all text-sm text-primary underline">
          <ExternalLink className="h-4 w-4 shrink-0" /> {r.url}
        </a>
      )}
      {(r.type === "docx" || r.type === "pptx") && url && file && (
        <a href={url} download={file.name} className="inline-flex items-center gap-2 text-sm text-primary underline">
          <Download className="h-4 w-4" /> Download original ({file.name})
        </a>
      )}

      {/* Summary (generated once, saved; only regenerated when you ask) */}
      {AI_FEATURES && (<Card className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold">Summary</p>
          {!r.summary ? (
            <Button size="sm" disabled={!ai || sumBusy || r.status === "pending"} onClick={summarize} style={color ? { backgroundColor: color } : undefined} className="text-white">
              <Sparkles className="h-4 w-4" /> {sumBusy ? "Writing…" : "Generate summary"}
            </Button>
          ) : confirmRegen ? (
            <span className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => setConfirmRegen(false)}>Keep</Button>
              <Button size="sm" variant="outline" onClick={summarize} disabled={sumBusy}>Regenerate</Button>
            </span>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setConfirmRegen(true)} aria-label="Regenerate summary"><RefreshCw className="h-4 w-4" /></Button>
          )}
        </div>
        {r.summary ? <Markdown>{r.summary}</Markdown> : <p className="text-sm text-muted-foreground">Made once and saved, so it never costs tokens again.</p>}
        {sumErr && <p className="text-sm text-red-600">{sumErr}</p>}
        {ai === false && <AiKeyNotice />}
      </Card>)}

      {/* Extracted text */}
      <Card className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="font-semibold">Text from this file</p>
          {r.status === "extracted" && r.type !== "text" && r.type !== "link" && r.type !== "youtube" && (
            <Button variant="outline" size="sm" onClick={() => setShowText((s) => !s)}>{showText ? "Hide" : "Show"}</Button>
          )}
        </div>
        {r.status === "pending" && (
          <p className="text-sm text-muted-foreground">
            {progress ?? "Not read yet."}{" "}
            <Button variant="outline" size="sm" onClick={() => processResource(r.id, setProgress)}>Read now</Button>
          </p>
        )}
        {r.status === "failed" && (
          <div className="space-y-2 text-sm">
            <p className="text-red-600">Couldn&apos;t read the text from this file.</p>
            <Button variant="outline" size="sm" onClick={async () => { await db.resources.update(r.id, { status: "pending" }); processResource(r.id, setProgress); }}>
              <RefreshCw className="h-4 w-4" /> Try again
            </Button>
          </div>
        )}
        {r.status !== "pending" && (
          <p className="text-xs text-muted-foreground">
            {r.extractedText ? `${r.extractedText.length.toLocaleString()} characters, read once and saved.` : "No text found."}
          </p>
        )}
        {(showText || r.type === "text") && r.extractedText && (
          <pre className="max-h-[60dvh] overflow-auto whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm font-sans">{r.extractedText}</pre>
        )}
      </Card>

      <div className="flex justify-end">
        {confirmDel ? (
          <span className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmDel(false)}>Cancel</Button>
            <Button size="sm" className="bg-red-600 text-white" onClick={async () => { await deleteResource(r.id); router.push(back); }}>Delete for good</Button>
          </span>
        ) : (
          <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setConfirmDel(true)}><Trash2 className="h-4 w-4" /> Delete</Button>
        )}
      </div>
    </div>
  );
}

function EditForm({ initial, onSave, onCancel }: {
  initial: { title: string; chapter: string; tags: string };
  onSave: (v: { title: string; chapter: string; tags: string }) => void;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  return (
    <Card className="space-y-2">
      <Input value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} placeholder="Title" />
      <Input value={v.chapter} onChange={(e) => setV({ ...v, chapter: e.target.value })} placeholder="Chapter or topic" />
      <Input value={v.tags} onChange={(e) => setV({ ...v, tags: e.target.value })} placeholder="Tags, separated by commas" />
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
        <Button size="sm" onClick={() => onSave(v)}>Save</Button>
      </div>
    </Card>
  );
}
