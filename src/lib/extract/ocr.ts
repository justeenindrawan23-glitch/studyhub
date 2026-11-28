"use client";
import type { Worker } from "tesseract.js";

let worker: Promise<Worker> | null = null;

/** On-device OCR (English + Bahasa Indonesia). Free, no API tokens. */
export async function ocrImage(image: HTMLCanvasElement | Blob): Promise<string> {
  if (!worker) {
    worker = import("tesseract.js").then(({ createWorker }) => createWorker(["eng", "ind"]));
  }
  const w = await worker;
  const { data } = await w.recognize(image);
  return data.text.replace(/[ \t]+/g, " ").trim();
}
