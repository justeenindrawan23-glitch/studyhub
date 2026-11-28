"use client";
import type { PDFDocumentProxy } from "pdfjs-dist";

let lib: typeof import("pdfjs-dist") | null = null;

export async function loadPdfjs() {
  if (!lib) {
    lib = await import("pdfjs-dist");
    lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  }
  return lib;
}

export async function openPdf(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  const pdfjs = await loadPdfjs();
  // pdf.js takes ownership of the buffer, so pass a copy.
  return pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) }).promise;
}

/** Render one page to a canvas. Used by the viewer and by OCR for scanned pages. */
export async function renderPage(doc: PDFDocumentProxy, n: number, canvas: HTMLCanvasElement, width: number) {
  const page = await doc.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const scale = width / base.width;
  const dpr = typeof window === "undefined" ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  const vp = page.getViewport({ scale: scale * dpr });
  canvas.width = vp.width;
  canvas.height = vp.height;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${vp.height / dpr}px`;
  await page.render({ canvasContext: canvas.getContext("2d")!, viewport: vp }).promise;
}

/**
 * Text per page. Pages with almost no text are treated as scanned and OCR'd.
 * Returns text with "[page N]" markers so chunks can point back to a page.
 */
export async function extractPdf(data: ArrayBuffer, onProgress?: (msg: string) => void): Promise<string> {
  const doc = await openPdf(data);
  const parts: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    onProgress?.(`Reading page ${n} of ${doc.numPages}`);
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    let text = content.items
      .map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : " ") : ""))
      .join("")
      .replace(/[ \t]+/g, " ")
      .trim();
    if (text.length < 20) {
      onProgress?.(`Scanning page ${n} of ${doc.numPages} (OCR)`);
      const canvas = document.createElement("canvas");
      await renderPage(doc, n, canvas, 1400);
      const { ocrImage } = await import("./ocr");
      text = await ocrImage(canvas);
    }
    if (text) parts.push(`[page ${n}]\n${text}`);
  }
  await doc.destroy();
  return parts.join("\n\n");
}
