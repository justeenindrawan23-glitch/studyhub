"use client";
import { db, newId, now, type Resource, type ResourceType } from "@/lib/db";
import type { SubjectId, TermId } from "@/lib/constants";
import { detectType, extractText, sha256, youtubeId } from "@/lib/extract";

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
 * Extract text once. If the same file was already processed anywhere (another subject/term),
 * its text is copied instead of extracting again.
 */
export async function processResource(id: string, onProgress?: (m: string) => void) {
  if (running.has(id)) return;
  running.add(id);
  try {
    const r = await db.resources.get(id);
    if (!r || r.status !== "pending" || !r.fileId) return;
    const twin = r.contentHash
      ? await db.resources.where("contentHash").equals(r.contentHash)
          .filter((x) => x.id !== id && x.status !== "pending" && x.status !== "failed" && !!x.extractedText)
          .first()
      : undefined;
    let text = twin?.extractedText;
    if (!text) {
      const file = await db.files.get(r.fileId);
      if (!file) throw new Error("File missing");
      text = await extractText(r.type, file.blob, onProgress);
    }
    await db.resources.update(id, { extractedText: text, status: "extracted", updatedAt: now() });
  } catch (e) {
    console.error(e);
    await db.resources.update(id, { status: "failed", updatedAt: now() });
  } finally {
    running.delete(id);
  }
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
