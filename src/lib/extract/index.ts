"use client";
import type { ResourceType } from "@/lib/db";

export function detectType(file: File): ResourceType | null {
  const n = file.name.toLowerCase();
  if (file.type === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (file.type.startsWith("image/")) return "image";
  if (n.endsWith(".docx")) return "docx";
  if (n.endsWith(".pptx")) return "pptx";
  if (n.endsWith(".txt") || n.endsWith(".md")) return "text";
  return null;
}

export const ACCEPT = ".pdf,.docx,.pptx,.txt,.md,image/*";

export async function sha256(data: ArrayBuffer | string): Promise<string> {
  const buf = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Extract plain text from an uploaded file. Runs once per file, on the device. */
export async function extractText(type: ResourceType, blob: Blob, onProgress?: (m: string) => void): Promise<string> {
  switch (type) {
    case "pdf":
      return (await import("./pdf")).extractPdf(await blob.arrayBuffer(), onProgress);
    case "image":
      onProgress?.("Scanning image (OCR)");
      return (await import("./ocr")).ocrImage(blob);
    case "docx":
      return (await import("./office")).extractDocx(await blob.arrayBuffer());
    case "pptx":
      return (await import("./office")).extractPptx(await blob.arrayBuffer());
    case "text":
      return (await blob.text()).trim();
    default:
      return "";
  }
}

export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  return m ? m[1] : null;
}
