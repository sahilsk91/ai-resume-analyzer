import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { generateInterviewPrep } from "@/lib/llm";
import { resolveReportInput, persistBestEffort } from "@/lib/report-input";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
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
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));

    const input = await resolveReportInput(id, body);
    if ("error" in input) {
      return NextResponse.json({ error: input.error }, { status: 404 });
    }

    const questions = await generateInterviewPrep({
      resumeText: input.resumeText,
      jobDescription: input.jobDescription,
      analysisSummary: input.summary,
    });

    if (!questions.length) {
      return NextResponse.json(
        { error: "The model returned no questions. Please try again." },
        { status: 502 }
      );
    }

    const saved = input.reportId
      ? await persistBestEffort(() =>
          db.interviewPrep.create({
            data: {
              reportId: input.reportId as string,
              questionsJson: JSON.stringify(questions),
            },
          })
        )
      : null;

    return NextResponse.json({
      id: saved?.id ?? `local-${Date.now()}`,
      questions,
      createdAt: saved?.createdAt ?? new Date().toISOString(),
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
