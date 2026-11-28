/// <reference lib="webworker" />
import { pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

// Small multilingual model (English + Bahasa Indonesia), 384 dimensions.
// Downloaded once (~120 MB), then cached by the browser and works offline.
const MODEL = "Xenova/multilingual-e5-small";
let extractor: Promise<FeatureExtractionPipeline> | null = null;

function load(onProgress: (p: number) => void) {
  if (!extractor) {
    extractor = pipeline("feature-extraction", MODEL, {
      dtype: "q8",
      progress_callback: (e: { status: string; progress?: number }) => {
        if (e.status === "progress" && typeof e.progress === "number") onProgress(e.progress);
      },
    }) as Promise<FeatureExtractionPipeline>;
  }
  return extractor;
}

self.onmessage = async (ev: MessageEvent<{ id: number; texts: string[] }>) => {
  const { id, texts } = ev.data;
  try {
    const ext = await load((p) => self.postMessage({ id, progress: p }));
    const vectors: number[][] = [];
    for (let i = 0; i < texts.length; i += 8) {
      const out = await ext(texts.slice(i, i + 8), { pooling: "mean", normalize: true });
      vectors.push(...(out.tolist() as number[][]));
    }
    self.postMessage({ id, vectors });
  } catch (e) {
    self.postMessage({ id, error: e instanceof Error ? e.message : String(e) });
  }
};
