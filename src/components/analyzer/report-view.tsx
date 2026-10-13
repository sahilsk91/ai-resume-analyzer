"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  X,
  AlertTriangle,
  Info,
  Lightbulb,
  CircleCheck,
  Sparkles,
  FileText,
  Clock,
  Type,
  Download,
  FileDown,
  PenLine,
  MessageCircleQuestion,
  Gauge as GaugeIcon,
  GitCompareArrows,
  BarChart3,
  Target,
} from "lucide-react";
import type { AnalysisResult } from "@/lib/types";
import { ScoreGauge } from "./score-gauge";
import { ScoreBar } from "./score-bar";
import { CoverLetterPanel } from "./cover-letter-panel";
import { InterviewPrepPanel } from "./interview-prep-panel";
import { RewritePanel } from "./rewrite-panel";
import { KeywordHighlighter } from "./keyword-highlighter";
import { ShareButton } from "./share-button";
import { BeforeAfterPanel } from "./before-after-panel";
import { RoleMatchPanel } from "./role-match-panel";
import { KeywordDensity } from "./keyword-density";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface ReportViewProps {
  data: {
    id: string;
    createdAt: string;
    analysis: AnalysisResult;
    resume?: {
      text?: string;
    };
  };
  onClear: () => void;
}

type Tab =
  | "analysis"
  | "cover-letter"
  | "interview-prep"
  | "rewrites"
  | "keyword-map"
  | "before-after"
  | "role-match"
  | "density";

const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "analysis", label: "Analysis", icon: GaugeIcon },
  { id: "cover-letter", label: "Cover Letter", icon: PenLine },
  { id: "interview-prep", label: "Interview Prep", icon: MessageCircleQuestion },
  { id: "rewrites", label: "Rewrites", icon: FileDown },
  { id: "before-after", label: "Before/After", icon: GitCompareArrows },
  { id: "keyword-map", label: "Keyword Map", icon: Type },
  { id: "density", label: "Density", icon: BarChart3 },
  { id: "role-match", label: "Role Match", icon: Target },
];

const severityConfig = {
  critical: {
    icon: AlertTriangle,
    color: "text-destructive",
    bar: "bg-destructive",
    bg: "bg-destructive/5",
    border: "border-destructive/20",
  },
  warning: {
    icon: AlertTriangle,
    color: "text-[oklch(0.6_0.16_50)]",
    bar: "bg-[oklch(0.65_0.16_50)]",
    bg: "bg-[oklch(0.65_0.16_50_/_0.06)]",
    border: "border-[oklch(0.65_0.16_50_/_0.25)]",
  },
  info: {
    icon: Info,
    color: "text-[oklch(0.5_0.1_230)]",
    bar: "bg-[oklch(0.5_0.1_230)]",
    bg: "bg-[oklch(0.5_0.1_230_/_0.06)]",
    border: "border-[oklch(0.5_0.1_230_/_0.2)]",
  },
  success: {
    icon: CircleCheck,
    color: "text-primary",
    bar: "bg-primary",
    bg: "bg-primary/5",
    border: "border-primary/20",
  },
} as const;

const categoryLabel: Record<string, string> = {
  formatting: "Formatting",
  content: "Content",
  keyword: "Keywords",
  impact: "Impact",
  structure: "Structure",
};

export function ReportView({ data, onClear }: ReportViewProps) {
  const { analysis, createdAt } = data;
  const date = new Date(createdAt);
  const [tab, setTab] = useState<Tab>("analysis");
  const [exporting, setExporting] = useState(false);

  const downloadJson = () => {
    const payload = {
      reportId: data.id,
      generatedAt: createdAt,
      fileName: analysis.fileName,
      wordCount: analysis.wordCount,
      scores: { ats: analysis.atsScore, overall: analysis.overallScore, ...analysis.scores },
      summary: analysis.summary,
      strengths: analysis.strengths,
      weaknesses: analysis.weaknesses,
      skills: analysis.skills,
      feedback: analysis.feedback,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ledger-report-${analysis.fileName.replace(/\.[^.]+$/, "")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPdf = async () => {
    setExporting(true);
    try {
      // Stateless POST: carries the full report so export never depends on
      // which serverless instance holds the database row.
      const res = await fetch(`/api/reports/${data.id}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: analysis.fileName,
          wordCount: analysis.wordCount,
          createdAt,
          atsScore: analysis.atsScore,
          overallScore: analysis.overallScore,
          scores: analysis.scores,
          summary: analysis.summary,
          strengths: analysis.strengths,
          weaknesses: analysis.weaknesses,
          skills: analysis.skills,
          feedback: analysis.feedback,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Export failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ledger-report-${analysis.fileName.replace(/\.[^.]+$/, "")}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("PDF exported");
    } catch (err) {
      toast.error("PDF export failed", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-7"
    >
      {/* Report header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <div className="flex items-center gap-2">
            <FileText className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="max-w-[200px] truncate text-sm font-medium text-foreground sm:max-w-xs">
              {analysis.fileName}
            </span>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            <Type className="h-3 w-3" />
            {analysis.wordCount.toLocaleString()} words
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            <Clock className="h-3 w-3" />
            {date.toLocaleString(undefined, {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ShareButton reportId={data.id} />
          <Button
            variant="outline"
            size="sm"
            onClick={downloadPdf}
            disabled={exporting}
            className="h-8 gap-1.5 rounded-md font-mono text-[11px] uppercase tracking-wide"
          >
            <FileDown className="h-3 w-3" />
            {exporting ? "Preparing…" : "PDF"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={downloadJson}
            className="h-8 gap-1.5 font-mono text-[11px] uppercase tracking-wide"
          >
            <Download className="h-3 w-3" />
            JSON
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClear}
            className="h-8 font-mono text-[11px] uppercase tracking-wide"
          >
            New
          </Button>
        </div>
      </div>

      {/* Tab nav */}
      <div className="-mx-1 flex items-center gap-0.5 overflow-x-auto scroll-thin border-b border-border/60 px-1 pb-px">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-sm transition-colors ${
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <t.icon className="h-3.5 w-3.5" />
              <span className="hidden font-mono text-[11px] uppercase tracking-wide sm:inline">
                {t.label}
              </span>
              {active && (
                <motion.span
                  layoutId="report-tab-underline"
                  className="absolute inset-x-0 -bottom-px h-0.5 bg-primary"
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                />
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {tab === "analysis" && (
          <motion.div
            key="analysis"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            <AnalysisTab analysis={analysis} createdAt={createdAt} />
          </motion.div>
        )}
        {tab === "cover-letter" && (
          <motion.div
            key="cover-letter"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            <CoverLetterPanel reportId={data.id} resumeText={data.resume?.text} jobDescription={analysis.jobDescription} />
          </motion.div>
        )}
        {tab === "interview-prep" && (
          <motion.div
            key="interview-prep"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            <InterviewPrepPanel reportId={data.id} resumeText={data.resume?.text} jobDescription={analysis.jobDescription} summary={analysis.summary} />
          </motion.div>
        )}
        {tab === "rewrites" && (
          <motion.div
            key="rewrites"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            <RewritePanel reportId={data.id} resumeText={data.resume?.text} jobDescription={analysis.jobDescription} />
          </motion.div>
        )}
        {tab === "keyword-map" && (
          <motion.div
            key="keyword-map"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            {data.resume?.text ? (
              <KeywordHighlighter
                resumeText={data.resume.text}
                fileName={analysis.fileName}
                wordCount={analysis.wordCount}
                skills={analysis.skills}
              />
            ) : (
              <div className="rounded-md border border-dashed border-border/70 bg-muted/20 px-6 py-14 text-center text-sm text-muted-foreground">
                Résumé text unavailable for this report.
              </div>
            )}
          </motion.div>
        )}
        {tab === "before-after" && (
          <motion.div
            key="before-after"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            <BeforeAfterPanel reportId={data.id} resumeText={data.resume?.text} />
          </motion.div>
        )}
        {tab === "density" && (
          <motion.div
            key="density"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            {data.resume?.text ? (
              <KeywordDensity resumeText={data.resume.text} skills={analysis.skills} />
            ) : (
              <div className="rounded-md border border-dashed border-border/70 bg-muted/20 px-6 py-14 text-center text-sm text-muted-foreground">
                Résumé text unavailable for this report.
              </div>
            )}
          </motion.div>
        )}
        {tab === "role-match" && (
          <motion.div
            key="role-match"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            <RoleMatchPanel reportId={data.id} reportJobDescription={analysis.jobDescription} resumeText={data.resume?.text} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function AnalysisTab({
  analysis,
  createdAt,
}: {
  analysis: AnalysisResult;
  createdAt: string;
}) {
  return (
    <div className="space-y-7">
      {/* Score hero block */}
      <div className="relative overflow-hidden rounded-xl border border-border/60 bg-gradient-to-br from-card via-card to-muted/30 p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/5 blur-3xl" />
        <div className="relative grid grid-cols-1 gap-6 lg:grid-cols-[auto_1fr] lg:gap-12">
          <div className="flex justify-center lg:justify-start">
            <ScoreGauge
              score={analysis.atsScore}
              label="ATS Score"
              sublabel={
                analysis.atsScore >= 75
                  ? "Recruiter-ready"
                  : analysis.atsScore >= 50
                  ? "Approaching"
                  : "Below bar"
              }
            />
          </div>
          <div className="flex flex-col justify-center space-y-5">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                The verdict
              </p>
              <p className="mt-2.5 font-serif text-xl leading-snug text-foreground text-balance sm:text-2xl">
                <span className="text-primary">“</span>
                {analysis.summary}
                <span className="text-primary">”</span>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-border/60 pt-4 sm:grid-cols-4">
              <Stat label="Overall" value={analysis.overallScore} />
              <Stat label="Content" value={analysis.scores.content} />
              <Stat label="Format" value={analysis.scores.format} />
              <Stat label="Impact" value={analysis.scores.impact} />
            </div>
          </div>
        </div>
      </div>

      {/* Sub-scores */}
      <div className="rounded-xl border border-border/60 bg-card p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="font-serif text-base italic text-foreground">Score breakdown</h3>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            4 dimensions
          </span>
        </div>
        <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
          <ScoreBar label="Content" score={analysis.scores.content} description="Depth & relevance" delay={0.1} />
          <ScoreBar label="Format" score={analysis.scores.format} description="Structure & readability" delay={0.2} />
          <ScoreBar label="Keywords" score={analysis.scores.keyword} description="Role alignment" delay={0.3} />
          <ScoreBar label="Impact" score={analysis.scores.impact} description="Quantified results" delay={0.4} />
        </div>
      </div>

      {/* Strengths & Weaknesses */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Panel title="Strengths" count={analysis.strengths.length} accent="primary">
          <ul className="space-y-2.5">
            {analysis.strengths.length === 0 && (
              <li className="text-sm italic text-muted-foreground">None flagged.</li>
            )}
            {analysis.strengths.map((s, i) => (
              <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-foreground/90">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Weaknesses" count={analysis.weaknesses.length} accent="destructive">
          <ul className="space-y-2.5">
            {analysis.weaknesses.length === 0 && (
              <li className="text-sm italic text-muted-foreground">None flagged.</li>
            )}
            {analysis.weaknesses.map((s, i) => (
              <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-foreground/90">
                <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {/* Skills */}
      <div className="rounded-xl border border-border/60 bg-card p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="font-serif text-base italic text-foreground">Skills audit</h3>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {analysis.skills.present.length} present · {analysis.skills.missing.length} missing
          </span>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <SkillGroup title="Present" items={analysis.skills.present} tone="primary" icon={Check} />
          <SkillGroup title="Missing" items={analysis.skills.missing} tone="destructive" icon={X} />
          <SkillGroup title="Recommended" items={analysis.skills.recommended} tone="amber" icon={Lightbulb} />
        </div>
      </div>

      {/* Feedback */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-base italic text-foreground">Editorial notes</h3>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {analysis.feedback.length} {analysis.feedback.length === 1 ? "note" : "notes"}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {analysis.feedback.map((f, i) => {
            const cfg = severityConfig[f.severity] ?? severityConfig.info;
            const Icon = cfg.icon;
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 * i, duration: 0.35 }}
                className={`relative overflow-hidden rounded-md border ${cfg.border} ${cfg.bg} p-4 transition-shadow hover:shadow-sm`}
              >
                <span className={`absolute left-0 top-0 h-full w-0.5 ${cfg.bar}`} />
                <div className="flex items-start gap-2.5 pl-1.5">
                  <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${cfg.color}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-medium text-foreground">{f.title}</h4>
                      <span className="shrink-0 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                        {categoryLabel[f.category] ?? f.category}
                      </span>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-foreground/75">
                      {f.message}
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}
          {analysis.feedback.length === 0 && (
            <div className="col-span-full flex items-center gap-2 rounded-md border border-border/60 bg-muted/30 p-6 text-sm italic text-muted-foreground">
              <Sparkles className="h-4 w-4" />
              No specific notes — the résumé passed editorial review.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 font-mono text-lg font-medium tabular-nums text-foreground">
        {value}
        <span className="ml-0.5 text-xs text-muted-foreground">/100</span>
      </p>
    </div>
  );
}

function Panel({
  title,
  count,
  accent,
  children,
}: {
  title: string;
  count: number;
  accent: "primary" | "destructive";
  children: React.ReactNode;
}) {
  const dot = accent === "primary" ? "bg-primary" : "bg-destructive";
  return (
    <div className="rounded-xl border border-border/60 bg-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
          <h3 className="font-serif text-base italic text-foreground">{title}</h3>
        </div>
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
          {String(count).padStart(2, "0")}
        </span>
      </div>
      {children}
    </div>
  );
}

function SkillGroup({
  title,
  items,
  tone,
  icon: Icon,
}: {
  title: string;
  items: string[];
  tone: "primary" | "destructive" | "amber";
  icon: React.ComponentType<{ className?: string }>;
}) {
  const toneClasses = {
    primary: "border-primary/25 bg-primary/5 text-primary",
    destructive: "border-destructive/25 bg-destructive/5 text-destructive",
    amber: "border-[oklch(0.65_0.16_50_/_0.3)] bg-[oklch(0.65_0.16_50_/_0.06)] text-[oklch(0.5_0.16_50)]",
  }[tone];
  const iconColor = {
    primary: "text-primary",
    destructive: "text-destructive",
    amber: "text-[oklch(0.5_0.16_50)]",
  }[tone];

  return (
    <div>
      <div className="mb-2.5 flex items-center gap-1.5">
        <Icon className={`h-3 w-3 ${iconColor}`} />
        <h4 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          {title}
        </h4>
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
          ({items.length})
        </span>
      </div>
      {items.length === 0 ? (
        <p className="text-xs italic text-muted-foreground">—</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.map((s, i) => (
            <span
              key={i}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium ${toneClasses}`}
            >
              {s}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
