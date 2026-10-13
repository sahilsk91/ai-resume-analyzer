import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RewriteLike {
  id?: string;
  original: string;
  suggested: string;
  category?: string;
}

function applyRewrites(original: string, rewrites: RewriteLike[]) {
  let after = original;
  const applied: { rewriteId: string; found: boolean }[] = [];
  rewrites.forEach((r, i) => {
    if (!r.original || !r.suggested) return;
    const before = after;
    after = after.replace(r.original, r.suggested);
    applied.push({ rewriteId: r.id ?? `local-${i}`, found: before !== after });
  });
  return {
    original,
    after,
    rewrites,
    appliedCount: applied.filter((a) => a.found).length,
    totalRewrites: rewrites.length,
  };
}

// GET — returns the original résumé text and the "after" version with rewrites applied.
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const report = await db.analysisReport.findUnique({
      where: { id },
      include: { resume: true, rewrites: { orderBy: { createdAt: "asc" } } },
    });
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    const original = report.resume.text;
    const rewrites: RewriteLike[] = report.rewrites.map((r) => ({
      id: r.id,
      original: r.original,
      suggested: r.suggested,
      category: r.category,
    }));

    return NextResponse.json(applyRewrites(original, rewrites));
  } catch (err) {
    console.error("[before-after GET]", err);
    return NextResponse.json({ error: "Failed to build before/after." }, { status: 500 });
  }
}

// POST — stateless: caller supplies the original text + rewrites directly.
// No database needed.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const original = typeof body.originalText === "string" ? body.originalText : "";
    const rewrites = Array.isArray(body.rewrites)
      ? (body.rewrites as RewriteLike[]).filter(
          (r) => r && typeof r.original === "string" && typeof r.suggested === "string"
        )
      : [];
    if (original.trim().length < 30) {
      return NextResponse.json({ error: "Original text is required." }, { status: 422 });
    }
    if (!rewrites.length) {
      return NextResponse.json(
        { error: "No rewrites supplied. Generate rewrites first." },
        { status: 422 }
      );
    }
    return NextResponse.json(applyRewrites(original, rewrites));
  } catch (err) {
    console.error("[before-after POST]", err);
    return NextResponse.json({ error: "Failed to build before/after." }, { status: 500 });
  }
}
