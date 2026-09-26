import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { generateRewriteSuggestions } from "@/lib/llm";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const report = await db.analysisReport.findUnique({
      where: { id },
      include: { rewrites: { orderBy: { createdAt: "asc" } } },
    });
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    return NextResponse.json({
      rewrites: report.rewrites.map((r) => ({
        id: r.id,
        original: r.original,
        suggested: r.suggested,
        rationale: r.rationale,
        category: r.category,
      })),
    });
  } catch (err) {
    console.error("[rewrites GET]", err);
    return NextResponse.json({ error: "Failed to load rewrites." }, { status: 500 });
  }
}

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const report = await db.analysisReport.findUnique({
      where: { id },
      include: { resume: true },
    });
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    // Replace any prior set
    await db.rewriteSuggestion.deleteMany({ where: { reportId: report.id } });

    const suggestions = await generateRewriteSuggestions({
      resumeText: report.resume.text,
      jobDescription: report.jobDescription ?? undefined,
    });

    if (!suggestions.length) {
      return NextResponse.json(
        { error: "The model returned no suggestions. Please try again." },
        { status: 502 }
      );
    }

    await db.rewriteSuggestion.createMany({
      data: suggestions.map((s) => ({
        reportId: report.id,
        original: s.original,
        suggested: s.suggested,
        rationale: s.rationale,
        category: s.category,
      })),
    });

    const saved = await db.rewriteSuggestion.findMany({
      where: { reportId: report.id },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      rewrites: saved.map((r) => ({
        id: r.id,
        original: r.original,
        suggested: r.suggested,
        rationale: r.rationale,
        category: r.category,
      })),
    });
  } catch (err) {
    console.error("[rewrites POST]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Rewrite generation failed." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await db.rewriteSuggestion.deleteMany({ where: { reportId: id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[rewrites DELETE]", err);
    return NextResponse.json({ error: "Failed to clear rewrites." }, { status: 500 });
  }
}
