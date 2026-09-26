import { PDFParse } from "pdf-parse";

/**
 * Extract plain text from a PDF buffer using pdf-parse v2 (pdfjs-dist backed).
 * Falls back gracefully if the PDF is image-only (returns what it can).
 */
export async function extractPdfText(buffer: Buffer): Promise<{
  text: string;
  pageCount: number;
}> {
  let parser: PDFParse | null = null;
  try {
    parser = new PDFParse({
      data: new Uint8Array(buffer),
      // Use no external worker; runs inline in Node
      isEvalSupported: false,
      useSystemFonts: true,
    });

    const result = await parser.getText();
    const text = (result?.text || "").replace(/\u0000/g, "").trim();
    return {
      text,
      pageCount: result?.total ?? 0,
    };
  } catch (err) {
    console.error("[pdf] extraction failed:", err);
    return { text: "", pageCount: 0 };
  } finally {
    if (parser) {
      try {
        await parser.destroy();
      } catch {
        // noop
      }
    }
  }
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}
