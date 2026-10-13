import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { extractPdfText, countWords } from "@/lib/pdf";
import { analyzeResume } from "@/lib/llm";
import type { AnalysisResult } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60; // Vercel Hobby/Pro safe ceiling for one batch

interface BatchResult {
  index: number;
  fileName: string;
  ok: boolean;
  error?: string;
  reportId?: string;
  analysis?: AnalysisResult;
  createdAt?: string;
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    const jobDescription = (formData.get("jobDescription") as string) || "";

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No files provided." }, { status: 400 });
    }
    if (files.length > 5) {
      return NextResponse.json(
        { error: "Batch is limited to 5 files at a time." },
        { status: 413 }
      );
    }

    const results: BatchResult[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const fileName = file.name || `resume-${i + 1}.pdf`;
        const fileType = file.type || "application/pdf";
        const fileSize = file.size;
        let text = "";

        if (fileName.toLowerCase().endsWith(".pdf") || fileType.includes("pdf")) {
          const buf = Buffer.from(await file.arrayBuffer());
          const result = await extractPdfText(buf);
          text = result.text;
        } else if (
          fileName.toLowerCase().endsWith(".txt") ||
          fileType.startsWith("text/")
        ) {
          text = await file.text();
        } else {
          results.push({
            index: i,
            fileName,
            ok: false,
            error: "Unsupported file type (PDF or TXT only).",
          });
          continue;
        }

        if (!text || text.trim().length < 30) {
          results.push({
            index: i,
            fileName,
            ok: false,
            error: "Could not extract enough text from this file.",
          });
          continue;
        }

        const wordCount = countWords(text);

        const analysis: AnalysisResult = await analyzeResume({
          resumeText: text,
          fileName,
          wordCount,
          jobDescription: jobDescription.trim() || undefined,
        });

        const resume = await db.resume.create({
          data: { fileName, fileType, fileSize, text, wordCount },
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
          await db.skill.createMany({
            data: [
              ...analysis.skills.present.map((name) => ({ name, type: "present" as const, category: "general", reportId: report.id })),
              ...analysis.skills.missing.map((name) => ({ name, type: "missing" as const, category: "general", reportId: report.id })),
              ...analysis.skills.recommended.map((name) => ({ name, type: "recommended" as const, category: "general", reportId: report.id })),
            ],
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

        results.push({
          index: i,
          fileName,
          ok: true,
          reportId: report.id,
          analysis,
          createdAt: report.createdAt.toISOString(),
        });
      } catch (err) {
        results.push({
          index: i,
          fileName: file.name || `resume-${i + 1}`,
          ok: false,
          error: err instanceof Error ? err.message : "Analysis failed.",
        });
      }
    }

    return NextResponse.json({ results });
  } catch (err) {
    console.error("[analyze-batch]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Batch analysis failed." },
      { status: 500 }
    );
  }
}
