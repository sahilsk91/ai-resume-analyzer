import ZAI from "z-ai-web-dev-sdk";
import type { AnalysisResult, FeedbackItem, SkillSet } from "./types";

type ZaiClient = Awaited<ReturnType<typeof ZAI.create>>;

/**
 * Resolve the Z.ai client in any environment.
 * Local dev uses `.z-ai-config` via `ZAI.create()`; hosted runtimes
 * (Vercel) have no config file, so fall back to env vars.
 * Returns null when no credentials exist — callers use offline heuristics.
 */
async function getZaiClient(): Promise<ZaiClient | null> {
  try {
    return await ZAI.create();
  } catch {
    // No .z-ai-config on this machine — try env vars.
  }
  const baseUrl = process.env.Z_AI_BASE_URL;
  const apiKey = process.env.Z_AI_API_KEY;
  if (!baseUrl || !apiKey) return null;
  const Ctor = ZAI as unknown as new (config: {
    baseUrl: string;
    apiKey: string;
  }) => ZaiClient;
  return new Ctor({ baseUrl, apiKey });
}

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

/**
 * Single place where chat completions go out. Injects an explicit model
 * when the backend needs one (e.g. NVIDIA's OpenAI-compatible API via
 * Z_AI_BASE_URL + Z_AI_API_KEY + Z_AI_MODEL). Z.ai's own backend supplies
 * its default model, so nothing changes there.
 */
async function complete(
  zai: ZaiClient,
  messages: ChatMessage[],
  opts?: { maxTokens?: number }
) {
  const model =
    process.env.Z_AI_MODEL ||
    (process.env.Z_AI_API_KEY?.startsWith('nvapi-')
      ? 'nvidia/nemotron-3.5-lightning-30b-a3b'
      : undefined);
  return zai.chat.completions.create({
    ...(model ? { model } : {}),
    messages,
    thinking: { type: 'disabled' },
    temperature: 0.3,
    // Hard ceiling so slow models can never blow past the 60s serverless
    // timeout. Every prompt in this file fits well under it.
    max_tokens: opts?.maxTokens ?? 2500,
  });
}

const SYSTEM_PROMPT = `You are Ledger, an expert ATS (Applicant Tracking System) strategist and senior technical recruiter with 15+ years reviewing resumes for Fortune 500 companies. You analyze resumes with the rigor of an editor and the precision of an engineer.

Your job: produce a sharp, honest, editorial-quality resume analysis. You are NOT sycophantic. If something is weak, say so plainly. If something is strong, acknowledge it briefly. Avoid filler, avoid clichés, avoid corporate fluff.

You ALWAYS respond with a single valid JSON object and nothing else — no markdown fences, no preamble, no commentary. The JSON must conform exactly to this schema:

{
  "atsScore": number (0-100, integer),
  "overallScore": number (0-100, integer),
  "scores": {
    "content": number (0-100),
    "format": number (0-100),
    "keyword": number (0-100),
    "impact": number (0-100)
  },
  "summary": string (2-3 sentences, editorial tone, the honest verdict),
  "strengths": string[] (3-4 specific, concrete strengths),
  "weaknesses": string[] (3-4 specific, concrete weaknesses),
  "skills": {
    "present": string[] (skills clearly demonstrated in the resume),
    "missing": string[] (skills expected for the target role but absent),
    "recommended": string[] (skills worth adding to be more competitive)
  },
  "feedback": [ // exactly 5-6 items, highest-signal first
    {
      "category": "formatting" | "content" | "keyword" | "impact" | "structure",
      "title": string (short, 3-7 words),
      "message": string (1-2 sentences, actionable),
      "severity": "info" | "warning" | "critical" | "success"
    }
  ]
}

Scoring guidance:
- atsScore: how well the resume will be parsed and ranked by automated ATS software (consider: clean section headers, standard titles, keyword density, no complex tables/columns, contact info present, no images).
- content: depth and relevance of experience described.
- format: readability, structure, consistency, length appropriateness.
- keyword: alignment with the target role's expected vocabulary.
- impact: use of quantified achievements, action verbs, measurable outcomes.
- overallScore: weighted holistic verdict (lean conservative).

If a job description is provided, calibrate "missing" and "recommended" skills and the keyword score against it. If none is provided, infer a plausible target role from the resume and calibrate accordingly.

Be specific. "Add more keywords" is bad feedback. "Replace 'responsible for' with action verbs like 'Spearheaded' and add 2 quantified metrics per role" is good feedback. Every feedback message must be independently actionable.`;

export async function analyzeResume(params: {
  resumeText: string;
  fileName: string;
  wordCount: number;
  jobDescription?: string;
}): Promise<AnalysisResult> {
  const { resumeText, fileName, wordCount, jobDescription } = params;

  let zai;
  try {
    zai = await getZaiClient();
    if (!zai) throw new Error("AI client unavailable");
  } catch {
    return heuristicAnalysis(params);
  }

  const userContent = jobDescription
    ? `Analyze this resume against the provided job description.

RESUME FILENAME: ${fileName}
RESUME WORD COUNT: ${wordCount}

TARGET JOB DESCRIPTION:
"""
${jobDescription.slice(0, 2500)}
"""

RESUME TEXT:
"""
${resumeText.slice(0, 7000)}
"""

Return ONLY the JSON object.`
    : `Analyze this resume. Infer the most plausible target role and calibrate accordingly.

RESUME FILENAME: ${fileName}
RESUME WORD COUNT: ${wordCount}

RESUME TEXT:
"""
${resumeText.slice(0, 7000)}
"""

Return ONLY the JSON object.`;

  const completion = await complete(zai, [
      { role: "assistant", content: SYSTEM_PROMPT },
      { role: "user", content: userContent },
    ]).catch(() => null);
  if (!completion) return heuristicAnalysis(params);

  const raw = completion.choices[0]?.message?.content ?? "";
  const parsed = safeParseAnalysis(raw);

  return {
    ...parsed,
    wordCount,
    fileName,
    jobDescription: jobDescription || undefined,
  };
}

function safeParseAnalysis(raw: string): Omit<
  AnalysisResult,
  "wordCount" | "fileName" | "jobDescription"
> {
  // Strip markdown fences if present
  let cleaned = raw.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  }

  // Try direct parse first
  let obj: Record<string, unknown> | null = null;
  try {
    obj = JSON.parse(cleaned);
  } catch {
    // Fallback: extract first {...} block
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        obj = JSON.parse(match[0]);
      } catch {
        obj = null;
      }
    }
  }

  if (!obj) {
    return fallbackAnalysis(raw);
  }

  const scores = (obj.scores as Record<string, number>) || {};
  const skills = (obj.skills as Record<string, string[]>) || {};
  const feedback = Array.isArray(obj.feedback) ? obj.feedback : [];

  return {
    atsScore: clamp(obj.atsScore as number),
    overallScore: clamp(obj.overallScore as number),
    scores: {
      content: clamp(scores.content),
      format: clamp(scores.format),
      keyword: clamp(scores.keyword),
      impact: clamp(scores.impact),
    },
    summary: String(obj.summary || "Analysis unavailable."),
    strengths: toStringArray(obj.strengths),
    weaknesses: toStringArray(obj.weaknesses),
    skills: {
      present: toStringArray(skills.present),
      missing: toStringArray(skills.missing),
      recommended: toStringArray(skills.recommended),
    },
    feedback: (feedback as FeedbackItem[]).slice(0, 6).map((f) => ({
      category: (f.category as FeedbackItem["category"]) || "content",
      title: String(f.title || "Note").slice(0, 80),
      message: String(f.message || ""),
      severity: (f.severity as FeedbackItem["severity"]) || "info",
    })),
  };
}

function clamp(n: unknown, min = 0, max = 100): number {
  const num = typeof n === "number" ? n : parseInt(String(n), 10);
  if (Number.isNaN(num)) return 0;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function toStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x) => typeof x === "string" && x.trim().length > 0)
    .map((x) => (x as string).trim())
    .slice(0, 20);
}

const COMMON_SKILLS = [
  "JavaScript", "TypeScript", "Python", "Java", "React", "Next.js",
  "Node.js", "SQL", "Git", "AWS", "Docker", "Communication",
  "Leadership", "Project Management", "Problem Solving", "Agile",
];

function heuristicAnalysis(params: {
  resumeText: string;
  fileName: string;
  wordCount: number;
  jobDescription?: string;
}): AnalysisResult {
  const { resumeText, fileName, wordCount, jobDescription } = params;
  const lower = resumeText.toLowerCase();
  const present = COMMON_SKILLS.filter((s) => lower.includes(s.toLowerCase()));
  const missing = COMMON_SKILLS.filter((s) => !lower.includes(s.toLowerCase())).slice(0, 5);
  const hasEmail = /@/.test(resumeText);
  const hasNumbers = /\d+%|\d+\+? years?|\$\d+|\d+x/i.test(resumeText);
  const sections = ["experience", "education", "skills"].filter((s) => lower.includes(s)).length;
  const content = Math.min(95, 45 + Math.min(40, Math.floor(wordCount / 12)) + sections * 4);
  const format = Math.min(95, 55 + sections * 8 + (hasEmail ? 8 : 0));
  const impact = Math.min(95, hasNumbers ? 72 : 48);
  const keyword = Math.min(95, 40 + present.length * 5 + (jobDescription ? 5 : 0));
  const ats = Math.round((content + format + keyword + impact) / 4);
  const overall = Math.round((content * 0.3 + format * 0.2 + keyword * 0.25 + impact * 0.25));
  return {
    atsScore: ats,
    overallScore: overall,
    scores: { content, format, keyword, impact },
    summary: `Offline heuristic review of ${fileName} (${wordCount} words): ${sections}/3 core sections found, ${present.length} recognized skills, ${hasNumbers ? "quantified achievements present" : "few quantified achievements"}. Add a Z.ai API key for a full editorial AI review.`,
    strengths: [
      ...(hasEmail ? ["Contact information is present and parseable."] : []),
      ...(hasNumbers ? ["Uses quantified achievements, which ATS and recruiters reward."] : []),
      ...(sections >= 2 ? ["Core resume sections are present."] : []),
      ...(present.length > 0 ? [`Demonstrates concrete skills: ${present.slice(0, 4).join(", ")}.`] : []),
    ].slice(0, 5),
    weaknesses: [
      ...(!hasNumbers ? ["Add measurable outcomes (%, $, time saved) to each role."] : []),
      ...(sections < 3 ? ["Add missing core sections (Experience, Education, Skills)."] : []),
      ...(missing.length > 0 ? [`Consider adding: ${missing.slice(0, 3).join(", ")} if truthful.`] : []),
      ...(wordCount < 200 ? ["Resume looks short — expand each role with 2-3 bullets."] : []),
      ...(wordCount > 900 ? ["Resume looks long — trim to the most relevant 1-2 pages."] : []),
    ].slice(0, 5),
    skills: { present, missing, recommended: missing.slice(0, 3) },
    feedback: [
      {
        category: "content",
        title: "Offline mode active",
        message: "AI vision key is not configured, so this is a rules-based review. Add Z.ai credentials for the full editorial analysis.",
        severity: "warning",
      },
      {
        category: "impact",
        title: "Quantify every role",
        message: "Add 1-2 numbers per bullet: scope, scale, or outcome. Numbers carry disproportionate weight with recruiters.",
        severity: "info",
      },
    ],
    wordCount,
    fileName,
    jobDescription: jobDescription || undefined,
  };
}

function fallbackAnalysis(raw: string): Omit<
  AnalysisResult,
  "wordCount" | "fileName" | "jobDescription"
> {
  return {
    atsScore: 0,
    overallScore: 0,
    scores: { content: 0, format: 0, keyword: 0, impact: 0 },
    summary:
      "The analysis could not be parsed into a structured report. Please try again with a clearer resume.",
    strengths: [],
    weaknesses: ["Analysis parsing failed — retry recommended."],
    skills: { present: [], missing: [], recommended: [] },
    feedback: [
      {
        category: "content",
        title: "Analysis error",
        message: `Raw response: ${raw.slice(0, 200)}`,
        severity: "critical",
      },
    ],
  };
}

export type { SkillSet };

// ============================================================
// Cover letter generation
// ============================================================

export type CoverLetterTone = "professional" | "enthusiastic" | "concise" | "formal";

export async function generateCoverLetter(params: {
  resumeText: string;
  jobDescription?: string;
  tone: CoverLetterTone;
}): Promise<string> {
  const { resumeText, jobDescription, tone } = params;
  let zai;
  try {
    zai = await getZaiClient();
    if (!zai) throw new Error("AI client unavailable");
  } catch {
    const name = resumeText.split("\n")[0]?.trim() || "Candidate";
    return `Dear Hiring Manager,\n\nI am excited to apply for this role. With experience reflected in my resume (${resumeText.slice(0, 120).replace(/\s+/g, " ")}...), I bring relevant skills and a track record of delivery.\n\nThis draft was generated in offline mode because no AI key is configured. Add a Z.ai API key for a tailored ${tone} cover letter${jobDescription ? " matched to your job description" : ""}.\n\nSincerely,\n${name}`;
  }

  const toneGuidance = {
    professional: "polished, confident, measured — the safe default for most roles",
    enthusiastic: "warm and energetic, showing genuine excitement for the role and company",
    concise: "tight and direct — no more than 3 short paragraphs, every sentence earning its place",
    formal: "traditional, conservative — suitable for law, finance, academia, government",
  }[tone];

  const systemPrompt = `You are Ledger, an expert cover-letter writer and senior recruiter. You write cover letters that read like a thoughtful human, not a template. They are specific to the role, reference concrete achievements from the résumé, and avoid clichés ("I am writing to apply", "I believe I would be a great fit", "passionate about", "team player", etc.).

Write a single cover letter in plain text (no markdown, no headers like "Dear Hiring Manager" as a label — just write it naturally). Sign off as "Sincerely, [Candidate Name]" using the name found in the résumé (or "Sincerely," if no name is detectable).

Tone: ${toneGuidance}.
Length: 250-350 words (about 3 paragraphs for professional/enthusiastic/formal; 2 tight paragraphs for concise).`;

  const userContent = jobDescription
    ? `Write a cover letter tailored to this job description, drawing specific evidence from the résumé.

JOB DESCRIPTION:
"""
${jobDescription.slice(0, 2500)}
"""

RÉSUMÉ:
"""
${resumeText.slice(0, 6000)}
"""

Return ONLY the cover letter text.`
    : `Write a cover letter for a plausible target role inferred from the résumé, drawing specific evidence from it.

RÉSUMÉ:
"""
${resumeText.slice(0, 6000)}
"""

Return ONLY the cover letter text.`;

  const completion = await complete(zai, [
      { role: "assistant", content: systemPrompt },
      { role: "user", content: userContent },
    ]).catch(() => null);
  if (!completion) return `Draft unavailable: AI service unreachable. Resume excerpt: ${resumeText.slice(0, 200)}.`;

  const content = completion.choices[0]?.message?.content ?? "";
  return content.trim();
}

// ============================================================
// Interview prep question generation
// ============================================================

export interface InterviewQuestion {
  question: string;
  category: "behavioral" | "technical" | "experience" | "motivation" | "situational";
  why: string; // why the recruiter asks this, given the resume
  suggestedApproach: string; // how the candidate should answer, grounded in their resume
}

export async function generateInterviewPrep(params: {
  resumeText: string;
  jobDescription?: string;
  analysisSummary?: string;
}): Promise<InterviewQuestion[]> {
  const { resumeText, jobDescription, analysisSummary } = params;
  let zai;
  try {
    zai = await getZaiClient();
    if (!zai) throw new Error("AI client unavailable");
  } catch {
    return [
      { question: "Walk me through your most impactful recent role.", category: "experience", why: "Openers reveal how you prioritize scope and outcomes.", suggestedApproach: "Use 2 minutes: context, your actions, one quantified result from your resume." },
      { question: "Tell me about a disagreement with a teammate and how you resolved it.", category: "behavioral", why: "Collaboration signal every hiring manager probes.", suggestedApproach: "Pick a real example, show listening first, then the decision and what changed." },
      { question: "What is the hardest technical problem you solved recently?", category: "technical", why: "Depth check on your claimed skills.", suggestedApproach: "Go one level deeper than your resume bullet: constraints, options, why you chose your path." },
    ];
  }

  const systemPrompt = `You are Ledger, a senior interviewer who has run thousands of technical and behavioral interviews. Given a résumé (and optionally a target job description), you predict the exact questions a sharp interviewer would ask this specific candidate — grounded in gaps, claims, and experience in their résumé, not generic questions.

You ALWAYS respond with a single valid JSON array (no markdown fences, no preamble). The array contains 8-10 objects, each:
{
  "question": string (the exact question the interviewer would ask, in their voice),
  "category": "behavioral" | "technical" | "experience" | "motivation" | "situational",
  "why": string (1 sentence: why THIS candidate will be asked this, grounded in their résumé),
  "suggestedApproach": string (1-2 sentences: how to answer well, using their actual experience)
}

Mix categories. Make questions specific to the résumé — never generic. If a résumé claims a metric (e.g. "reduced bundle size by 40%"), probe it. If a gap exists, probe it. If a transition is visible, probe it.`;

  const userContent = `RÉSUMÉ:
"""
${resumeText.slice(0, 6000)}
"""
${jobDescription ? `\nTARGET JOB DESCRIPTION:\n"""\n${jobDescription.slice(0, 2500)}\n"""\n` : ""}
${analysisSummary ? `\nANALYSIS VERDICT (for context):\n${analysisSummary}\n` : ""}

Return ONLY the JSON array.`;

  const completion = await complete(zai, [
      { role: "assistant", content: systemPrompt },
      { role: "user", content: userContent },
    ]).catch(() => null);
  if (!completion) return [];

  const raw = completion.choices[0]?.message?.content ?? "";
  return safeParseQuestions(raw);
}

function safeParseQuestions(raw: string): InterviewQuestion[] {
  let cleaned = raw.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  }
  let arr: unknown = null;
  try {
    arr = JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        arr = JSON.parse(match[0]);
      } catch {
        arr = null;
      }
    }
  }
  if (!Array.isArray(arr)) return [];
  const validCats = ["behavioral", "technical", "experience", "motivation", "situational"] as const;
  return arr
    .filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null)
    .map((x) => ({
      question: String(x.question || "").trim(),
      category: (validCats as readonly string[]).includes(String(x.category))
        ? (x.category as InterviewQuestion["category"])
        : "experience",
      why: String(x.why || "").trim(),
      suggestedApproach: String(x.suggestedApproach || "").trim(),
    }))
    .filter((q) => q.question.length > 0)
    .slice(0, 10);
}

// ============================================================
// Résumé rewriting suggestions (line-by-line)
// ============================================================

export type RewriteCategory = "impact" | "clarity" | "keyword" | "quantification" | "verb";

export interface RewriteSuggestion {
  original: string;
  suggested: string;
  rationale: string;
  category: RewriteCategory;
}

export async function generateRewriteSuggestions(params: {
  resumeText: string;
  jobDescription?: string;
}): Promise<RewriteSuggestion[]> {
  const { resumeText, jobDescription } = params;
  let zai;
  try {
    zai = await getZaiClient();
    if (!zai) throw new Error("AI client unavailable");
  } catch {
    return [];
  }

  const systemPrompt = `You are Ledger, an executive résumé editor. You rewrite weak résumé lines into strong ones using the recruiter's playbook: action verbs, quantified outcomes, concrete scope, role-aligned keywords. You do NOT invent metrics — if a number isn't in the original, you suggest a placeholder like "[X%]" so the candidate fills it in.

You ALWAYS respond with a single valid JSON array (no markdown fences, no preamble). The array contains 4-6 objects, each:
{
  "original": string (the exact weak line/phrase from the résumé — copy verbatim),
  "suggested": string (the rewritten, stronger version),
  "rationale": string (1 short sentence: what was weak and why the rewrite is better),
  "category": "impact" | "clarity" | "keyword" | "quantification" | "verb"
}

Pick the 4-6 weakest, most improvable lines from the résumé. Prioritize vague verbs ("responsible for", "helped with", "worked on"), unquantified claims, and missing role keywords. Skip lines that are already strong.`;

  const userContent = `RÉSUMÉ:
"""
${resumeText.slice(0, 7000)}
"""
${jobDescription ? `\nTARGET JOB DESCRIPTION (use to inform keyword/category choices):\n"""\n${jobDescription.slice(0, 2500)}\n"""\n` : ""}
Return ONLY the JSON array.`;

  const completion = await complete(zai, [
      { role: "assistant", content: systemPrompt },
      { role: "user", content: userContent },
    ], { maxTokens: 1500 }).catch(() => null);
  if (!completion) return [];

  const raw = completion.choices[0]?.message?.content ?? "";
  return safeParseRewrites(raw);
}

function safeParseRewrites(raw: string): RewriteSuggestion[] {
  let cleaned = raw.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  }
  let arr: unknown = null;
  try {
    arr = JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        arr = JSON.parse(match[0]);
      } catch {
        arr = null;
      }
    }
  }
  if (!Array.isArray(arr)) return [];
  const validCats = ["impact", "clarity", "keyword", "quantification", "verb"] as const;
  return arr
    .filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null)
    .map((x) => ({
      original: String(x.original || "").trim(),
      suggested: String(x.suggested || "").trim(),
      rationale: String(x.rationale || "").trim(),
      category: (validCats as readonly string[]).includes(String(x.category))
        ? (x.category as RewriteCategory)
        : "impact",
    }))
    .filter((r) => r.original.length > 0 && r.suggested.length > 0)
    .slice(0, 12);
}

// ============================================================
// Role-match scoring (résumé vs job description)
// ============================================================

export interface RoleMatchResult {
  overallFit: number; // 0-100
  skillsFit: number;
  experienceFit: number;
  seniorityFit: number;
  keywordFit: number;
  matchedSkills: string[];
  missingSkills: string[];
  summary: string;
  highlights: string[];
  concerns: string[];
}

export async function generateRoleMatch(params: {
  resumeText: string;
  jobDescription: string;
}): Promise<RoleMatchResult> {
  const { resumeText, jobDescription } = params;
  let zai;
  try {
    zai = await getZaiClient();
    if (!zai) throw new Error("AI client unavailable");
  } catch {
    return {
      overallFit: 50,
      skillsFit: 50,
      experienceFit: 50,
      seniorityFit: 50,
      keywordFit: 50,
      matchedSkills: [],
      missingSkills: [],
      summary: "Offline mode: AI key not configured, so role fit is a neutral placeholder. Add a Z.ai API key for a real match score.",
      highlights: [],
      concerns: ["AI role-match unavailable without API key."],
    };
  }

  const systemPrompt = `You are Ledger, a senior technical recruiter. Given a résumé and a target job description, you score how well the candidate fits the role — honestly and specifically. You are NOT sycophantic; if the fit is poor, say so.

You ALWAYS respond with a single valid JSON object (no markdown fences, no preamble):
{
  "overallFit": number (0-100, integer),
  "skillsFit": number (0-100),
  "experienceFit": number (0-100),
  "seniorityFit": number (0-100, does the candidate's seniority match the role's expected level),
  "keywordFit": number (0-100, alignment with the JD's vocabulary),
  "matchedSkills": string[] (skills in the résumé that the JD explicitly wants),
  "missingSkills": string[] (skills the JD wants that the résumé lacks),
  "summary": string (2-3 sentences, the honest verdict on fit),
  "highlights": string[] (2-4 specific strengths for THIS role),
  "concerns": string[] (2-4 specific gaps or risks for THIS role)
}

Be specific. Reference concrete evidence from both documents. Never generic.`;

  const userContent = `JOB DESCRIPTION:
"""
${jobDescription.slice(0, 2500)}
"""

RÉSUMÉ:
"""
${resumeText.slice(0, 6000)}
"""

Return ONLY the JSON object.`;

  const completion = await complete(zai, [
      { role: "assistant", content: systemPrompt },
      { role: "user", content: userContent },
    ]).catch(() => null);
  if (!completion) {
    return {
      overallFit: 0,
      skillsFit: 0,
      experienceFit: 0,
      seniorityFit: 0,
      keywordFit: 0,
      matchedSkills: [],
      missingSkills: [],
      summary: "AI service unreachable. Please try again.",
      highlights: [],
      concerns: ["Role-match request failed."],
    };
  }

  const raw = completion.choices[0]?.message?.content ?? "";
  return safeParseRoleMatch(raw);
}

function safeParseRoleMatch(raw: string): RoleMatchResult {
  let cleaned = raw.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  }
  let obj: Record<string, unknown> | null = null;
  try {
    obj = JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        obj = JSON.parse(match[0]);
      } catch {
        obj = null;
      }
    }
  }
  if (!obj) {
    return {
      overallFit: 0,
      skillsFit: 0,
      experienceFit: 0,
      seniorityFit: 0,
      keywordFit: 0,
      matchedSkills: [],
      missingSkills: [],
      summary: "Could not parse role-match response. Please try again.",
      highlights: [],
      concerns: ["Analysis parsing failed."],
    };
  }
  return {
    overallFit: clamp(obj.overallFit),
    skillsFit: clamp(obj.skillsFit),
    experienceFit: clamp(obj.experienceFit),
    seniorityFit: clamp(obj.seniorityFit),
    keywordFit: clamp(obj.keywordFit),
    matchedSkills: toStringArray(obj.matchedSkills),
    missingSkills: toStringArray(obj.missingSkills),
    summary: String(obj.summary || ""),
    highlights: toStringArray(obj.highlights),
    concerns: toStringArray(obj.concerns),
  };
}
