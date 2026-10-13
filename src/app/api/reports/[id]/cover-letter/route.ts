import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { generateCoverLetter, type CoverLetterTone } from "@/lib/llm";
import { resolveReportInput, persistBestEffort } from "@/lib/report-input";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const VALID_TONES: CoverLetterTone[] = ["professional", "enthusiastic", "concise", "formal"];

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const report = await db.analysisReport.findUnique({
      where: { id },
      include: { resume: true, coverLetters: { orderBy: { createdAt: "desc" } } },
    });
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    return NextResponse.json({
      coverLetters: report.coverLetters.map((c) => ({
        id: c.id,
        tone: c.tone,
        content: c.content,
        wordCount: c.wordCount,
        createdAt: c.createdAt,
      })),
    });
  } catch (err) {
    console.error("[cover-letter GET]", err);
    return NextResponse.json({ error: "Failed to load cover letters." }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const tone = (VALID_TONES as string[]).includes(body.tone)
      ? (body.tone as CoverLetterTone)
      : "professional";

    const input = await resolveReportInput(id, body);
    if ("error" in input) {
      return NextResponse.json({ error: input.error }, { status: 404 });
    }

    const content = await generateCoverLetter({
      resumeText: input.resumeText,
      jobDescription: input.jobDescription,
      tone,
    });

    if (!content || content.length < 20) {
      return NextResponse.json(
        { error: "The model returned an empty cover letter. Please try again." },
        { status: 502 }
      );
    }

    const wordCount = content.trim().split(/\s+/).length;
    const saved = input.reportId
      ? await persistBestEffort(() =>
          db.coverLetter.create({
            data: { reportId: input.reportId as string, content, tone, wordCount },
          })
        )
      : null;

    return NextResponse.json({
      id: saved?.id ?? `local-${Date.now()}`,
      tone,
      content,
      wordCount,
      createdAt: saved?.createdAt ?? new Date().toISOString(),
    });
  } catch (err) {
    console.error("[cover-letter POST]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Cover letter generation failed." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const url = new URL(req.url);
    const letterId = url.searchParams.get("letterId");
    if (!letterId) return NextResponse.json({ error: "letterId required." }, { status: 400 });

    await db.coverLetter.delete({ where: { id: letterId, reportId: id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[cover-letter DELETE]", err);
    return NextResponse.json({ error: "Failed to delete cover letter." }, { status: 500 });
  }
}
