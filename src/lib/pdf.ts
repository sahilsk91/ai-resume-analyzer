import { extractText } from "unpdf";

/**
 * Extract plain text from a PDF buffer using unpdf (serverless-safe:
 * no DOMMatrix / canvas native deps, unlike pdfjs-dist direct use).
 * Falls back gracefully if the PDF is image-only (returns what it can).
 */
export async function extractPdfText(buffer: Buffer): Promise<{
  text: string;
  pageCount: number;
}> {
  try {
    const result = await extractText(new Uint8Array(buffer));
    const raw = result.text;
    const text = (Array.isArray(raw) ? raw.join("\n") : raw || "")
      .replace(/\u0000/g, "")
      .trim();
    return {
      text,
      pageCount: result.totalPages ?? 0,
    };
  } catch (err) {
    console.error("[pdf] extraction failed:", err);
    return { text: "", pageCount: 0 };
  }
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}
