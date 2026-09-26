import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { generateInterviewPrep } from "@/lib/llm";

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
      include: { resume: true, interviewPrep: { orderBy: { createdAt: "desc" } } },
    });
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    return NextResponse.json({
      sets: report.interviewPrep.map((s) => ({
        id: s.id,
        questions: JSON.parse(s.questionsJson),
        createdAt: s.createdAt,
      })),
    });
  } catch (err) {
    console.error("[interview-prep GET]", err);
    return NextResponse.json({ error: "Failed to load interview prep." }, { status: 500 });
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

    const questions = await generateInterviewPrep({
      resumeText: report.resume.text,
      jobDescription: report.jobDescription ?? undefined,
      analysisSummary: report.summary,
    });

    if (!questions.length) {
      return NextResponse.json(
        { error: "The model returned no questions. Please try again." },
        { status: 502 }
      );
    }

    const saved = await db.interviewPrep.create({
      data: {
        reportId: report.id,
        questionsJson: JSON.stringify(questions),
      },
    });

    return NextResponse.json({
      id: saved.id,
      questions,
      createdAt: saved.createdAt,
    });
  } catch (err) {
    console.error("[interview-prep POST]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Interview prep generation failed." },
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
    const setId = url.searchParams.get("setId");
    if (!setId) return NextResponse.json({ error: "setId required." }, { status: 400 });

    await db.interviewPrep.delete({ where: { id: setId, reportId: id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[interview-prep DELETE]", err);
    return NextResponse.json({ error: "Failed to delete interview prep." }, { status: 500 });
  }
}
