"use client";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { ZoomIn, ZoomOut } from "lucide-react";
import { openPdf, renderPage } from "@/lib/extract/pdf";
import { Button } from "@/components/ui/button";

/** Renders pages only when they scroll into view, so big PDFs stay fast on phones. */
export function PdfViewer({ blob }: { blob: Blob }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let d: PDFDocumentProxy | null = null;
    blob.arrayBuffer().then(openPdf).then((x) => { d = x; setDoc(x); });
    return () => { d?.destroy(); };
  }, [blob]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{doc ? `${doc.numPages} pages` : "Loading…"}</span>
        <span className="flex gap-1">
          <Button variant="outline" size="sm" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} aria-label="Zoom out"><ZoomOut className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" onClick={() => setZoom((z) => Math.min(3, z + 0.25))} aria-label="Zoom in"><ZoomIn className="h-4 w-4" /></Button>
        </span>
      </div>
      <div ref={box} className="max-h-[75dvh] overflow-auto rounded-xl border border-border bg-muted">
        {doc && width > 0 &&
          Array.from({ length: doc.numPages }, (_, i) => (
            <PdfPage key={`${i}-${zoom}-${width}`} doc={doc} n={i + 1} width={(width - 16) * zoom} />
          ))}
      </div>
    </div>
  );
}

function PdfPage({ doc, n, width }: { doc: PDFDocumentProxy; n: number; width: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (visible && canvas.current) renderPage(doc, n, canvas.current, width).catch(() => {});
  }, [visible, doc, n, width]);

  return (
    <div ref={holder} className="m-2 bg-white shadow-sm" style={{ width, minHeight: visible ? undefined : width * 1.4 }}>
      <canvas ref={canvas} />
    </div>
  );
}
