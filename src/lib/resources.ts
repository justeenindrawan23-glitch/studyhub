"use client";
import { db, newId, now, type Resource, type ResourceType } from "@/lib/db";
import type { SubjectId, TermId } from "@/lib/constants";
import { detectType, extractText, sha256, youtubeId } from "@/lib/extract";
import { chunkText, estimateTokens } from "@/lib/chunk";
import { embedPassages } from "@/lib/embed";
import { AI_FEATURES } from "@/lib/constants";

export interface ResourceMeta { termId: TermId; subjectId: SubjectId; title: string; chapter?: string; tags: string[] }

export type AddResult = { id: string; duplicate: boolean };

async function findDuplicate(meta: ResourceMeta, hash: string) {
  return db.resources
    .where("contentHash").equals(hash)
    .filter((r) => r.termId === meta.termId && r.subjectId === meta.subjectId)
    .first();
}

export async function addFile(file: File, meta: ResourceMeta): Promise<AddResult> {
  const type = detectType(file);
  if (!type) throw new Error("This file type isn't supported. Use PDF, image, DOCX, PPTX or TXT.");
  const buf = await file.arrayBuffer();
  const hash = await sha256(buf);
  const dup = await findDuplicate(meta, hash);
  if (dup) return { id: dup.id, duplicate: true };

  const fileId = newId();
  const id = newId();
  const t = now();
  await db.transaction("rw", db.files, db.resources, async () => {
    await db.files.add({ id: fileId, blob: new Blob([buf], { type: file.type }), mime: file.type, size: file.size, name: file.name });
    await db.resources.add({
      id, createdAt: t, updatedAt: t, ...meta,
      title: meta.title || file.name.replace(/\.[^.]+$/, ""),
      type, fileId, contentHash: hash, status: "pending",
    });
  });
  return { id, duplicate: false };
}

export async function addLink(url: string, meta: ResourceMeta): Promise<AddResult> {
  const clean = url.trim();
  if (!/^https?:\/\//i.test(clean)) throw new Error("Links must start with http:// or https://");
  const type: ResourceType = youtubeId(clean) ? "youtube" : "link";
  const t = now();
  const id = newId();
  await db.resources.add({
    id, createdAt: t, updatedAt: t, ...meta, title: meta.title || clean,
    type, url: clean, contentHash: await sha256(clean),
    // Links have no file text. Whatever you type as the title/description is what's searchable.
    extractedText: meta.title, status: "extracted",
  });
  return { id, duplicate: false };
}

export async function addText(text: string, meta: ResourceMeta): Promise<AddResult> {
  const body = text.trim();
  if (!body) throw new Error("Paste some text first.");
  const hash = await sha256(body);
  const dup = await findDuplicate(meta, hash);
  if (dup) return { id: dup.id, duplicate: true };
  const t = now();
  const id = newId();
  await db.resources.add({
    id, createdAt: t, updatedAt: t, ...meta,
    title: meta.title || body.slice(0, 60), type: "text",
    contentHash: hash, extractedText: body, status: "extracted",
  });
  return { id, duplicate: false };
}

const running = new Set<string>();

/**
 * Runs once per resource: extract text, then split into chunks and embed them.
 * If the same file was already processed anywhere (another subject/term),
 * its text and chunks are copied instead of doing the work again.
 */
export async function processResource(id: string, onProgress?: (m: string) => void) {
  if (running.has(id)) return;
  running.add(id);
  try {
    let r = await db.resources.get(id);
    if (!r) return;
    if (r.status === "pending") {
      if (!r.fileId) return;
      const twin = await findTwin(r);
      let text = twin?.extractedText;
      if (!text) {
        const file = await db.files.get(r.fileId);
        if (!file) throw new Error("File missing");
        text = await extractText(r.type, file.blob, onProgress);
      }
      await db.resources.update(id, { extractedText: text, status: "extracted", updatedAt: now() });
      r = (await db.resources.get(id))!;
    }
    if (r.status === "extracted") await indexResource(r, onProgress, AI_FEATURES);
  } catch (e) {
    console.error(e);
    const cur = await db.resources.get(id);
    // Extraction failures mark the resource failed; embedding failures leave the text usable and retry later.
    if (cur?.status === "pending") await db.resources.update(id, { status: "failed", updatedAt: now() });
  } finally {
    running.delete(id);
  }
}

async function findTwin(r: Resource) {
  if (!r.contentHash) return undefined;
  return db.resources
    .where("contentHash").equals(r.contentHash)
    .filter((x) => x.id !== r.id && (x.status === "extracted" || x.status === "embedded") && !!x.extractedText)
    .first();
}

async function indexResource(r: Resource, onProgress?: (m: string) => void, embed = true) {
  const twin = await findTwin(r);
  if (twin?.status === "embedded") {
    const copied = await db.chunks.where("resourceId").equals(twin.id).toArray();
    if (copied.length) {
      await db.transaction("rw", db.chunks, db.resources, async () => {
        await db.chunks.where("resourceId").equals(r.id).delete();
        await db.chunks.bulkAdd(copied.map((c) => ({ ...c, id: newId(), resourceId: r.id, termId: r.termId, subjectId: r.subjectId })));
        await db.resources.update(r.id, { status: "embedded", updatedAt: now() });
      });
      return;
    }
  }
  const body = [r.title, r.extractedText ?? ""].filter(Boolean).join("\n\n");
  const raw = chunkText(body);
  const rows = raw.map((c, i) => ({
    id: newId(), resourceId: r.id, termId: r.termId, subjectId: r.subjectId,
    idx: i, text: c.text, page: c.page, tokenCount: estimateTokens(c.text),
  }));
  // Save chunks first so keyword search works even before the AI search model is downloaded.
  await db.transaction("rw", db.chunks, async () => {
    await db.chunks.where("resourceId").equals(r.id).delete();
    await db.chunks.bulkAdd(rows);
  });
  if (!embed) return; // AI off: text and keyword search are ready; embeddings run later if AI is turned on
  onProgress?.(`Preparing ${rows.length} chunks for the AI`);
  const vectors = await embedPassages(rows.map((c) => c.text), (p) => onProgress?.(`Downloading AI search model ${Math.round(p)}%`));
  await db.transaction("rw", db.chunks, db.resources, async () => {
    await Promise.all(rows.map((c, i) => db.chunks.update(c.id, { embedding: vectors[i] })));
    await db.resources.update(r.id, { status: "embedded", updatedAt: now() });
  });
}

export async function updateResource(id: string, patch: Partial<Pick<Resource, "title" | "chapter" | "tags">>) {
  await db.resources.update(id, { ...patch, updatedAt: now() });
}

export async function deleteResource(id: string) {
  await db.transaction("rw", db.resources, db.files, db.chunks, async () => {
    const r = await db.resources.get(id);
    if (!r) return;
    if (r.fileId) await db.files.delete(r.fileId);
    await db.chunks.where("resourceId").equals(id).delete();
    await db.resources.delete(id);
  });
}

export function parseTags(s: string): string[] {
  return [...new Set(s.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))];
}

/** Simple full-text search with a short snippet around the first match. */
export function matchResource(r: Resource, q: string): { hit: boolean; snippet?: string } {
  const query = q.trim().toLowerCase();
  if (!query) return { hit: true };
  const hay = `${r.title}\n${r.chapter ?? ""}\n${r.tags.join(" ")}`.toLowerCase();
  if (hay.includes(query)) return { hit: true };
  const text = r.extractedText ?? "";
  const i = text.toLowerCase().indexOf(query);
  if (i < 0) return { hit: false };
  const start = Math.max(0, i - 40);
  return { hit: true, snippet: (start ? "…" : "") + text.slice(start, i + query.length + 60).replace(/\s+/g, " ") + "…" };
}

/**
 * One-time summary, saved on the resource. Sends an even sample of chunks
 * (≈4k tokens max), never the whole file. Only regenerated when you ask.
 */
export async function generateSummary(id: string) {
  const r = await db.resources.get(id);
  if (!r) return;
  const { callAi, logUsage } = await import("@/lib/usage");
  const chunks = await db.chunks.where("resourceId").equals(id).sortBy("idx");
  const texts = chunks.length ? chunks.map((c) => c.text) : [(r.extractedText ?? "").slice(0, 16000)];
  const step = Math.max(1, Math.ceil(texts.length / 10));
  const sample: string[] = [];
  let size = 0;
  for (let i = 0; i < texts.length && size < 16000; i += step) {
    sample.push(texts[i]);
    size += texts[i].length;
  }
  const res = await callAi<{ text: string; usage: import("@/lib/ai/types").Usage }>("/api/summarize", { title: r.title, excerpts: sample });
  await logUsage(res.usage, "summary");
  await db.resources.update(id, { summary: res.text, summaryAt: now() });
}
