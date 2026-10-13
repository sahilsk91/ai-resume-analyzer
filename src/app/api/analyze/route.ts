import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { extractPdfText, countWords } from "@/lib/pdf";
import { analyzeResume } from "@/lib/llm";
import type { AnalysisResult } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const resumeText = formData.get("resumeText") as string | null;
    const jobDescription = (formData.get("jobDescription") as string) || "";
    const fileName = (formData.get("fileName") as string) || "";

    let text = "";
    let finalFileName = fileName;
    let fileType = "text/plain";
    let fileSize = 0;

    if (file && file.size > 0) {
      finalFileName = file.name || "resume.pdf";
      fileType = file.type || "application/pdf";
      fileSize = file.size;

      if (finalFileName.toLowerCase().endsWith(".pdf") || fileType.includes("pdf")) {
        const buf = Buffer.from(await file.arrayBuffer());
        const result = await extractPdfText(buf);
        text = result.text;
        if (!text) {
          return NextResponse.json(
            {
              error:
                "Could not extract text from this PDF. It may be image-only or corrupted. Try pasting the resume text instead.",
            },
            { status: 422 }
          );
        }
      } else if (
        finalFileName.toLowerCase().endsWith(".txt") ||
        fileType.startsWith("text/")
      ) {
        text = await file.text();
      } else {
        return NextResponse.json(
          { error: "Unsupported file type. Please upload a PDF or .txt file." },
          { status: 415 }
        );
      }
    } else if (resumeText && resumeText.trim().length > 0) {
      text = resumeText.trim();
      finalFileName = finalFileName || "pasted-resume.txt";
      fileType = "text/plain";
      fileSize = Buffer.byteLength(text, "utf8");
    } else {
      return NextResponse.json(
        { error: "Please upload a PDF file or paste your resume text." },
        { status: 400 }
      );
    }

    if (text.trim().length < 30) {
      return NextResponse.json(
        { error: "The resume text is too short to analyze meaningfully." },
        { status: 422 }
      );
    }

    const wordCount = countWords(text);

    // Run AI analysis
    const analysis: AnalysisResult = await analyzeResume({
      resumeText: text,
      fileName: finalFileName,
      wordCount,
      jobDescription: jobDescription.trim() || undefined,
    });

    // Persist to DB (optional — Vercel/serverless filesystems are read-only,
    // so analysis must still succeed even when writes fail).
    let reportId: string | null = null;
    let resumeId: string | null = null;
    let persisted = true;
    try {
      const resume = await db.resume.create({
        data: {
          fileName: finalFileName,
          fileType,
          fileSize,
          text,
          wordCount,
        },
      });

      const report = await db.analysisReport.create({
        data: {
          resumeId: resume.id,
          jobDescription: jobDescription.trim() || null,
          atsScore: analysis.atsScore,
          contentScore: analysis.scores.content,
          formatScore: analysis.scores.format,
          keywordScore: analysis.scores.keyword,
          impactScore: analysis.scores.impact,
          overallScore: analysis.overallScore,
          summary: analysis.summary,
          analysisJson: JSON.stringify({
            strengths: analysis.strengths,
            weaknesses: analysis.weaknesses,
            skills: analysis.skills,
          }),
        },
      });

      if (analysis.skills.present.length || analysis.skills.missing.length || analysis.skills.recommended.length) {
        const skillData = [
          ...analysis.skills.present.map((name) => ({ name, type: "present" as const, category: "general" })),
          ...analysis.skills.missing.map((name) => ({ name, type: "missing" as const, category: "general" })),
          ...analysis.skills.recommended.map((name) => ({ name, type: "recommended" as const, category: "general" })),
        ];
        await db.skill.createMany({
          data: skillData.map(({ name, type, category }) => ({ reportId: report.id, name, type, category })),
        });
      }

      if (analysis.feedback.length) {
        await db.feedback.createMany({
          data: analysis.feedback.map((f) => ({
            reportId: report.id,
            category: f.category,
            title: f.title,
            message: f.message,
            severity: f.severity,
          })),
        });
      }

      reportId = report.id;
      resumeId = resume.id;
    } catch (dbErr) {
      console.warn("[api/analyze] DB persist skipped:", dbErr);
      persisted = false;
    }

    return NextResponse.json({
      id: reportId,
      resumeId,
      analysis,
      persisted,
      createdAt: new Date().toISOString(),
      // Echo the text so follow-up tabs work statelessly even when the
      // next request lands on a fresh serverless instance.
      resume: { text },
    });
  } catch (err) {
    console.error("[api/analyze] error:", err);
    const message = err instanceof Error ? err.message : "Analysis failed unexpectedly.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
