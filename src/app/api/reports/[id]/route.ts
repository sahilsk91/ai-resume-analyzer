import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { AnalysisResult } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const report = await db.analysisReport.findUnique({
      where: { id },
      include: {
        resume: true,
        skills: true,
        feedback: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!report) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    let extra: { strengths?: string[]; weaknesses?: string[] } = {};
    try {
      extra = JSON.parse(report.analysisJson);
    } catch {
      extra = {};
    }

    const skills = {
      present: report.skills.filter((s) => s.type === "present").map((s) => s.name),
      missing: report.skills.filter((s) => s.type === "missing").map((s) => s.name),
      recommended: report.skills.filter((s) => s.type === "recommended").map((s) => s.name),
    };

    const analysis: AnalysisResult = {
      atsScore: report.atsScore,
      overallScore: report.overallScore,
      scores: {
        content: report.contentScore,
        format: report.formatScore,
        keyword: report.keywordScore,
        impact: report.impactScore,
      },
      summary: report.summary,
      strengths: extra.strengths ?? [],
      weaknesses: extra.weaknesses ?? [],
      skills,
      feedback: report.feedback.map((f) => ({
        category: f.category as AnalysisResult["feedback"][number]["category"],
        title: f.title,
        message: f.message,
        severity: f.severity as AnalysisResult["feedback"][number]["severity"],
      })),
      wordCount: report.resume.wordCount,
      fileName: report.resume.fileName,
      jobDescription: report.jobDescription ?? undefined,
    };

    return NextResponse.json({
      id: report.id,
      resumeId: report.resumeId,
      createdAt: report.createdAt,
      analysis,
      resume: {
        id: report.resume.id,
        fileName: report.resume.fileName,
        fileSize: report.resume.fileSize,
        wordCount: report.resume.wordCount,
        text: report.resume.text,
        createdAt: report.resume.createdAt,
      },
    });
  } catch (err) {
    console.error("[api/reports/[id]] GET error:", err);
    return NextResponse.json({ error: "Failed to load report." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const report = await db.analysisReport.findUnique({ where: { id } });
    if (!report) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    await db.analysisReport.delete({ where: { id } });
    // Resume orphan cleanup
    await db.resume.deleteMany({ where: { id: report.resumeId, reports: { none: {} } } });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/reports/[id]] DELETE error:", err);
    return NextResponse.json({ error: "Failed to delete report." }, { status: 500 });
  }
}
