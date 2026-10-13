import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildReportPdf, type PdfReportInput } from "@/lib/report-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" && v.length > 0 ? v : fallback;
}

function strArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string");
}

function num(v: unknown): number {
  const n = typeof v === "number" ? v : parseInt(String(v ?? "0"), 10);
  return Number.isNaN(n) ? 0 : n;
}

function pdfResponse(pdfBuffer: Buffer, fileName: string) {
  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="ledger-report-${fileName.replace(/\.[^.]+$/, "")}.pdf"`,
    },
  });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const report = await db.analysisReport.findUnique({
      where: { id },
      include: { resume: true, skills: true, feedback: { orderBy: { createdAt: "asc" } } },
    });
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    let extra: { strengths?: string[]; weaknesses?: string[] } = {};
    try {
      extra = JSON.parse(report.analysisJson);
    } catch {
      /* noop */
    }

    const input: PdfReportInput = {
      fileName: report.resume.fileName,
      wordCount: report.resume.wordCount,
      createdAt: report.createdAt,
      atsScore: report.atsScore,
      overallScore: report.overallScore,
      contentScore: report.contentScore,
      formatScore: report.formatScore,
      keywordScore: report.keywordScore,
      impactScore: report.impactScore,
      summary: report.summary,
      strengths: extra.strengths ?? [],
      weaknesses: extra.weaknesses ?? [],
      skills: {
        present: report.skills.filter((s) => s.type === "present").map((s) => s.name),
        missing: report.skills.filter((s) => s.type === "missing").map((s) => s.name),
        recommended: report.skills.filter((s) => s.type === "recommended").map((s) => s.name),
      },
      feedback: report.feedback.map((f) => ({
        category: f.category,
        title: f.title,
        message: f.message,
        severity: f.severity,
      })),
    };

    const pdfBuffer = await buildReportPdf(input);
    return pdfResponse(pdfBuffer, input.fileName);
  } catch (err) {
    console.error("[export PDF]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "PDF export failed." },
      { status: 500 }
    );
  }
}

// POST — stateless: caller supplies the full report payload. No DB needed.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const scores = (body.scores ?? {}) as Record<string, unknown>;
    const skills = (body.skills ?? {}) as Record<string, unknown>;

    const summary = str(body.summary);
    if (!summary) {
      return NextResponse.json({ error: "Report payload is required." }, { status: 422 });
    }

    const input: PdfReportInput = {
      fileName: str(body.fileName, "resume.txt"),
      wordCount: num(body.wordCount),
      createdAt: str(body.createdAt, new Date().toISOString()),
      atsScore: num(body.atsScore ?? scores.ats),
      overallScore: num(body.overallScore ?? scores.overall),
      contentScore: num(scores.content),
      formatScore: num(scores.format),
      keywordScore: num(scores.keyword),
      impactScore: num(scores.impact),
      summary,
      strengths: strArray(body.strengths),
      weaknesses: strArray(body.weaknesses),
      skills: {
        present: strArray(skills.present),
        missing: strArray(skills.missing),
        recommended: strArray(skills.recommended),
      },
      feedback: Array.isArray(body.feedback)
        ? body.feedback.map((f: Record<string, unknown>) => ({
            category: str(f.category, "content"),
            title: str(f.title, "Note"),
            message: str(f.message),
            severity: str(f.severity, "info"),
          }))
        : [],
    };

    const pdfBuffer = await buildReportPdf(input);
    return pdfResponse(pdfBuffer, input.fileName);
  } catch (err) {
    console.error("[export PDF POST]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "PDF export failed." },
      { status: 500 }
    );
  }
}
