import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const reports = await db.analysisReport.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        resume: true,
      },
    });

    const data = reports.map((r) => ({
      id: r.id,
      resumeId: r.resumeId,
      fileName: r.resume.fileName,
      fileSize: r.resume.fileSize,
      wordCount: r.resume.wordCount,
      atsScore: r.atsScore,
      overallScore: r.overallScore,
      summary: r.summary,
      createdAt: r.createdAt,
    }));

    return NextResponse.json({ reports: data });
  } catch (err) {
    console.error("[api/reports] error:", err);
    return NextResponse.json({ reports: [], warning: "History unavailable (database not writable)." });
  }
}
