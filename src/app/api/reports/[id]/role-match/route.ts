import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { generateRoleMatch } from "@/lib/llm";
import type { RoleMatchResult } from "@/lib/llm";
import { resolveReportInput } from "@/lib/report-input";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    // Role-match results are computed on demand and not persisted (they depend on the JD).
    // Return cached result from analysisJson if a jobDescription is stored.
    const report = await db.analysisReport.findUnique({
      where: { id },
      include: { resume: true },
    });
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    return NextResponse.json({
      jobDescription: report.jobDescription,
      hasJobDescription: !!report.jobDescription,
    });
  } catch (err) {
    console.error("[role-match GET]", err);
    return NextResponse.json({ error: "Failed." }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const jobDescriptionId = body.jobDescriptionId as string | undefined;
    const jobDescriptionText = body.jobDescription as string | undefined;

    const input = await resolveReportInput(id, body);
    if ("error" in input) {
      return NextResponse.json({ error: input.error }, { status: 404 });
    }

    let jd = "";
    if (jobDescriptionId) {
      const saved = await db.jobDescription.findUnique({ where: { id: jobDescriptionId } });
      if (!saved) {
        if (!jobDescriptionText && !input.jobDescription) {
          return NextResponse.json({ error: "Job description not found." }, { status: 404 });
        }
        jd = (jobDescriptionText ?? input.jobDescription ?? "").trim();
      } else {
        jd = saved.content;
      }
    } else if (jobDescriptionText && jobDescriptionText.trim().length > 30) {
      jd = jobDescriptionText.trim();
    } else if (input.jobDescription) {
      jd = input.jobDescription;
    } else {
      return NextResponse.json(
        { error: "A job description is required. Provide one in the analyzer or pick a saved one." },
        { status: 422 }
      );
    }

    const result: RoleMatchResult = await generateRoleMatch({
      resumeText: input.resumeText,
      jobDescription: jd,
    });

    return NextResponse.json({ result, jobDescription: jd.slice(0, 200) + (jd.length > 200 ? "…" : "") });
  } catch (err) {
    console.error("[role-match POST]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Role-match failed." },
      { status: 500 }
    );
  }
}
