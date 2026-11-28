/** Rough token estimate: ~4 characters per token for English/Indonesian. */
export const estimateTokens = (s: string) => Math.ceil(s.length / 4);

const TARGET = 1600; // ~400 tokens
const MAX = 2000; // ~500 tokens
const OVERLAP = 200; // ~50 tokens carried into the next chunk for context

export interface RawChunk { text: string; page?: number }

/**
 * Split extracted text into ~300-500 token chunks on paragraph and sentence
 * boundaries. "[page N]" / "[slide N]" markers become the chunk's page number.
 */
export function chunkText(text: string): RawChunk[] {
  const out: RawChunk[] = [];
  let page: number | undefined;
  let buf = "";
  let bufPage: number | undefined;

  const flush = () => {
    const t = buf.trim();
    if (t.length > 40) out.push({ text: t, page: bufPage });
    buf = t.length > OVERLAP ? t.slice(-OVERLAP).replace(/^\S*\s/, "") : "";
    bufPage = page;
  };

  for (const para of text.split(/\n\s*\n/)) {
    const marker = para.match(/^\[(?:page|slide) (\d+)\]\s*/);
    if (marker) page = Number(marker[1]);
    let p = marker ? para.slice(marker[0].length) : para;
    if (bufPage === undefined) bufPage = page;

    while (p.length > MAX) {
      // Break very long paragraphs at a sentence end.
      const cut = Math.max(p.lastIndexOf(". ", TARGET), p.lastIndexOf("\n", TARGET));
      const at = cut > TARGET / 2 ? cut + 1 : TARGET;
      buf += (buf ? "\n" : "") + p.slice(0, at);
      flush();
      p = p.slice(at);
    }
    if (buf.length + p.length > TARGET) flush();
    buf += (buf ? "\n\n" : "") + p;
  }
  if (buf.trim().length > 40 || out.length === 0) {
    const t = buf.trim();
    if (t) out.push({ text: t, page: bufPage });
  }
  return out;
}
