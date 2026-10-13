import { db } from "./db";

export interface ReportInput {
  resumeText: string;
  jobDescription?: string;
  summary?: string;
  /** The persisted report id, or null when running stateless. */
  reportId: string | null;
}

/**
 * Resolve the inputs a generator tab needs. Prefers caller-supplied
 * `resumeText` (stateless — works even when this serverless instance has
 * never seen the report) and falls back to the database lookup by id.
 */
export async function resolveReportInput(
  reportId: string,
  body: Record<string, unknown>
): Promise<ReportInput | { error: string }> {
  const text =
    typeof body.resumeText === "string" ? body.resumeText.trim() : "";
  const jd =
    typeof body.jobDescription === "string"
      ? body.jobDescription.trim()
      : "";
  const summary =
    typeof body.summary === "string" && body.summary.trim()
      ? body.summary.trim()
      : undefined;

  if (text.length >= 30) {
    return {
      resumeText: text,
      jobDescription: jd || undefined,
      summary,
      reportId: null,
    };
  }

  try {
    const report = await db.analysisReport.findUnique({
      where: { id: reportId },
      include: { resume: true },
    });
    if (!report) return { error: "Report not found." };
    return {
      resumeText: report.resume.text,
      jobDescription: report.jobDescription ?? jd ?? undefined,
      summary: report.summary,
      reportId: report.id,
    };
  } catch {
    return { error: "Report not found." };
  }
}

/** Best-effort persistence: never fail a generation because saving failed. */
export async function persistBestEffort<T>(
  fn: () => Promise<T>
): Promise<T | null> {
  try {
    return await fn();
  } catch (err) {
    console.warn("[persist] skipped:", (err as Error).message?.slice(0, 160));
    return null;
  }
}
