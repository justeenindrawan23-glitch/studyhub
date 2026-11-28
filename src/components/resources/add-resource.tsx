"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Link2, Type, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { ACCEPT } from "@/lib/extract";
import { addFile, addLink, addText, parseTags, processResource, type ResourceMeta } from "@/lib/resources";
import type { SubjectId, TermId } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Mode = "file" | "link" | "text";

export function AddResource({
  termId, subjectId, chapters, onClose,
}: { termId: TermId; subjectId: SubjectId; chapters: string[]; onClose: () => void }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("file");
  const [files, setFiles] = useState<File[]>([]);
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [chapter, setChapter] = useState("");
  const [tags, setTags] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function save() {
    setBusy(true);
    setMsg(null);
    const meta: ResourceMeta = { termId, subjectId, title: title.trim(), chapter: chapter.trim() || undefined, tags: parseTags(tags) };
    try {
      if (mode === "file") {
        if (!files.length) throw new Error("Choose a file first.");
        let dups = 0;
        const ids: string[] = [];
        for (const f of files) {
          const r = await addFile(f, files.length > 1 ? { ...meta, title: "" } : meta);
          if (r.duplicate) dups++;
          else ids.push(r.id);
        }
        // Extract in the background; the list shows progress.
        ids.forEach((id) => processResource(id));
        if (dups) setMsg(`${dups} file${dups > 1 ? "s were" : " was"} already uploaded here, so skipped.`);
        if (!dups) onClose();
      } else if (mode === "link") {
        await addLink(url, meta);
        onClose();
      } else {
        const r = await addText(text, meta);
        if (r.duplicate) router.push(`/t/${termId}/${subjectId}/resources/view?id=${r.id}`);
        onClose();
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const modes: { id: Mode; label: string; icon: typeof Upload }[] = [
    { id: "file", label: "File", icon: Upload },
    { id: "link", label: "Link", icon: Link2 },
    { id: "text", label: "Text", icon: Type },
  ];

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Add resource</p>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></Button>
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
        {modes.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setMode(id)}
            className={cn("flex items-center justify-center gap-1.5 rounded-md py-1.5 text-sm", mode === id ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {mode === "file" && (
        <button
          onClick={() => input.current?.click()}
          className="flex w-full flex-col items-center gap-1 rounded-lg border-2 border-dashed border-border p-6 text-sm text-muted-foreground"
        >
          <Upload className="h-6 w-6" />
          {files.length ? files.map((f) => f.name).join(", ") : "Tap to choose PDF, photo, Word, PowerPoint or TXT"}
          <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => setFiles([...(e.target.files ?? [])])} />
        </button>
      )}
      {mode === "link" && <Input placeholder="https://… (YouTube links play inside the app)" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" />}
      {mode === "text" && <Textarea placeholder="Paste text here" value={text} onChange={(e) => setText(e.target.value)} />}

      {!(mode === "file" && files.length > 1) && (
        <Input placeholder={mode === "link" ? "Title or short description" : "Title (optional)"} value={title} onChange={(e) => setTitle(e.target.value)} />
      )}
      <Input placeholder="Chapter or topic, e.g. Bab 3 Stoikiometri" value={chapter} onChange={(e) => setChapter(e.target.value)} list="chapters" />
      <datalist id="chapters">{chapters.map((c) => <option key={c} value={c} />)}</datalist>
      <Input placeholder="Tags, separated by commas" value={tags} onChange={(e) => setTags(e.target.value)} />

      {msg && <p className="text-sm text-amber-600 dark:text-amber-400">{msg}</p>}
      <Button className="w-full" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
    </div>
  );
}
