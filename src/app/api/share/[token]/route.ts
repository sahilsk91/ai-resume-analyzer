import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { AnalysisResult } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const share = await db.shareToken.findUnique({
      where: { token },
      include: {
        report: {
          include: { resume: true, skills: true, feedback: { orderBy: { createdAt: "asc" } } },
        },
      },
    });

    if (!share) return NextResponse.json({ error: "Invalid or expired link." }, { status: 404 });
    if (share.expiresAt && share.expiresAt < new Date()) {
      return NextResponse.json({ error: "This share link has expired." }, { status: 410 });
    }

    const { report } = share;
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

    // Increment view count (best-effort, non-blocking)
    db.shareToken
      .update({
        where: { id: share.id },
        data: { views: { increment: 1 }, lastViewedAt: new Date() },
      })
      .catch(() => {});

    return NextResponse.json({
      token: share.token,
      createdAt: share.createdAt,
      views: share.views + 1,
      reportId: report.id,
      reportCreatedAt: report.createdAt,
      analysis,
      resume: {
        fileName: report.resume.fileName,
        wordCount: report.resume.wordCount,
        createdAt: report.resume.createdAt,
      },
    });
  } catch (err) {
    console.error("[share/[token]]", err);
    return NextResponse.json({ error: "Failed to load shared report." }, { status: 500 });
  }
}
