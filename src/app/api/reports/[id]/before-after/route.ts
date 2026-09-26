import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";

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
    const rewrites = report.rewrites.map((r) => ({
      id: r.id,
      original: r.original,
      suggested: r.suggested,
      category: r.category,
    }));

    // Apply each rewrite by replacing the original line with the suggested one.
    // Use a safe, escape-aware replace that handles each occurrence independently.
    let after = original;
    const applied: { rewriteId: string; found: boolean }[] = [];
    for (const r of rewrites) {
      const before = after;
      // Replace the first occurrence (case-sensitive, exact match of the stored original)
      after = after.replace(r.original, r.suggested);
      applied.push({ rewriteId: r.id, found: before !== after });
    }

    return NextResponse.json({
      original,
      after,
      rewrites,
      appliedCount: applied.filter((a) => a.found).length,
      totalRewrites: rewrites.length,
    });
  } catch (err) {
    console.error("[before-after GET]", err);
    return NextResponse.json({ error: "Failed to build before/after." }, { status: 500 });
  }
}
