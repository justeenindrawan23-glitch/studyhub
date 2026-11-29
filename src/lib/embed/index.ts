"use client";

type Pending = { resolve: (v: Float32Array[]) => void; reject: (e: Error) => void; onProgress?: (p: number) => void };
let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, Pending>();

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL("./embed.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (ev) => {
      const { id, vectors, error, progress } = ev.data;
      const p = pending.get(id);
      if (!p) return;
      if (progress !== undefined) return p.onProgress?.(progress);
      pending.delete(id);
      if (error) p.reject(new Error(error));
      else p.resolve((vectors as number[][]).map((v) => Float32Array.from(v)));
    };
  }
  return worker;
}

function run(texts: string[], onProgress?: (p: number) => void): Promise<Float32Array[]> {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject, onProgress });
    getWorker().postMessage({ id, texts });
  });
}

// e5 models expect these prefixes.
export const embedPassages = (texts: string[], onProgress?: (p: number) => void) =>
  run(texts.map((t) => `passage: ${t}`), onProgress);

export async function embedQuery(text: string) {
  const [v] = await run([`query: ${text}`]);
  return v;
}

/** Vectors are normalized, so the dot product is the cosine similarity. */
export function cosine(a: Float32Array, b: Float32Array) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}
