// Shared types for AI Resume Analyzer

export type Severity = "info" | "warning" | "critical" | "success";
export type FeedbackCategory =
  | "formatting"
  | "content"
  | "keyword"
  | "impact"
  | "structure";

export interface FeedbackItem {
  category: FeedbackCategory;
  title: string;
  message: string;
  severity: Severity;
}

export interface SkillSet {
  present: string[];
  missing: string[];
  recommended: string[];
}

export interface AnalysisResult {
  atsScore: number;
  overallScore: number;
  scores: {
    content: number;
    format: number;
    keyword: number;
    impact: number;
  };
  summary: string;
  strengths: string[];
  weaknesses: string[];
  skills: SkillSet;
  feedback: FeedbackItem[];
  wordCount: number;
  fileName: string;
  jobDescription?: string;
}

export interface AnalysisReportWithRelations {
  id: string;
  resumeId: string;
  jobDescription: string | null;
  atsScore: number;
  contentScore: number;
  formatScore: number;
  keywordScore: number;
  impactScore: number;
  overallScore: number;
  summary: string;
  analysisJson: string;
  createdAt: string;
  skills: { id: string; name: string; category: string; type: string }[];
  feedback: {
    id: string;
    category: string;
    title: string;
    message: string;
    severity: string;
  }[];
  resume: {
    id: string;
    fileName: string;
    fileType: string;
    fileSize: number;
    wordCount: number;
    createdAt: string;
  };
}
