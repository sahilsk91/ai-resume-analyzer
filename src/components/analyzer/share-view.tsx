"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Loader2, FileText, Eye, ArrowLeft, AlertCircle } from "lucide-react";
import type { AnalysisResult } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { ScoreGauge } from "./score-gauge";
import { ScoreBar } from "./score-bar";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

interface SharedReport {
  token: string;
  createdAt: string;
  views: number;
  reportId: string;
  reportCreatedAt: string;
  analysis: AnalysisResult;
  resume: { fileName: string; wordCount: number; createdAt: string };
}

export function ShareGate() {
  const searchParams = useSearchParams();
  const shareToken = searchParams.get("share");
  const [data, setData] = useState<SharedReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!shareToken) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const res = await fetch(`/api/share/${shareToken}`, { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Invalid link.");
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load.");
      } finally {
        setLoading(false);
      }
    })();
  }, [shareToken]);

  if (!shareToken) return null;

  return (
    <div className="flex min-h-screen flex-col bg-grain">
      <SiteHeader />
      <main className="flex-1">
        <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
          {/* Shared-report banner */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/25 bg-primary/5 px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-foreground">
              <Eye className="h-4 w-4 text-primary" />
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Shared report
              </span>
              <span className="text-muted-foreground">·</span>
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                {data?.views ?? 0} views
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="h-8 gap-1.5 font-mono text-[11px] uppercase tracking-wide"
            >
              <a href="/">
                <ArrowLeft className="h-3 w-3" />
                Back to analyzer
              </a>
            </Button>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-border/60 bg-card py-20">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <p className="mt-4 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Loading shared report…
              </p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-destructive/25 bg-destructive/5 py-20 text-center">
              <AlertCircle className="h-6 w-6 text-destructive" />
              <p className="mt-4 font-serif text-lg italic text-foreground">
                {error}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                The link may be invalid, revoked, or expired.
              </p>
            </div>
          ) : data ? (
            <SharedReportView data={data} />
          ) : null}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function SharedReportView({ data }: { data: SharedReport }) {
  const a = data.analysis;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-7"
    >
      {/* Meta */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2">
          <FileText className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">{a.fileName}</span>
        </div>
        <span className="font-mono text-[11px] text-muted-foreground">
          {a.wordCount.toLocaleString()} words
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          Generated {new Date(data.reportCreatedAt).toLocaleString()}
        </span>
      </div>

      {/* Score hero */}
      <div className="relative overflow-hidden rounded-xl border border-border/60 bg-gradient-to-br from-card via-card to-muted/30 p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/5 blur-3xl" />
        <div className="relative grid grid-cols-1 gap-6 lg:grid-cols-[auto_1fr] lg:gap-12">
          <div className="flex justify-center lg:justify-start">
            <ScoreGauge
              score={a.atsScore}
              label="ATS Score"
              sublabel={a.atsScore >= 75 ? "Recruiter-ready" : a.atsScore >= 50 ? "Approaching" : "Below bar"}
            />
          </div>
          <div className="flex flex-col justify-center space-y-5">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                The verdict
              </p>
              <p className="mt-2.5 font-serif text-xl leading-snug text-foreground text-balance sm:text-2xl">
                <span className="text-primary">“</span>
                {a.summary}
                <span className="text-primary">”</span>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-border/60 pt-4 sm:grid-cols-4">
              <Stat label="Overall" value={a.overallScore} />
              <Stat label="Content" value={a.scores.content} />
              <Stat label="Format" value={a.scores.format} />
              <Stat label="Impact" value={a.scores.impact} />
            </div>
          </div>
        </div>
      </div>

      {/* Sub-scores */}
      <div className="rounded-xl border border-border/60 bg-card p-5 sm:p-6">
        <h3 className="mb-5 font-serif text-base italic text-foreground">Score breakdown</h3>
        <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
          <ScoreBar label="Content" score={a.scores.content} description="Depth & relevance" delay={0.1} />
          <ScoreBar label="Format" score={a.scores.format} description="Structure & readability" delay={0.2} />
          <ScoreBar label="Keywords" score={a.scores.keyword} description="Role alignment" delay={0.3} />
          <ScoreBar label="Impact" score={a.scores.impact} description="Quantified results" delay={0.4} />
        </div>
      </div>

      {/* Strengths / Weaknesses */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-border/60 bg-card p-5">
          <h3 className="mb-4 font-serif text-base italic text-foreground">Strengths</h3>
          <ul className="space-y-2.5">
            {a.strengths.length === 0 && <li className="text-sm italic text-muted-foreground">None flagged.</li>}
            {a.strengths.map((s, i) => (
              <li key={i} className="text-sm leading-relaxed text-foreground/90">· {s}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-border/60 bg-card p-5">
          <h3 className="mb-4 font-serif text-base italic text-foreground">Weaknesses</h3>
          <ul className="space-y-2.5">
            {a.weaknesses.length === 0 && <li className="text-sm italic text-muted-foreground">None flagged.</li>}
            {a.weaknesses.map((s, i) => (
              <li key={i} className="text-sm leading-relaxed text-foreground/90">· {s}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Skills */}
      <div className="rounded-xl border border-border/60 bg-card p-5 sm:p-6">
        <h3 className="mb-5 font-serif text-base italic text-foreground">Skills audit</h3>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <SkillCol title="Present" items={a.skills.present} tone="primary" />
          <SkillCol title="Missing" items={a.skills.missing} tone="destructive" />
          <SkillCol title="Recommended" items={a.skills.recommended} tone="amber" />
        </div>
      </div>

      {/* CTA */}
      <div className="rounded-lg border border-border/60 bg-muted/20 p-5 text-center">
        <p className="font-serif text-base italic text-foreground">
          Want a report like this for your résumé?
        </p>
        <Button asChild className="mt-3 h-9 gap-1.5 font-mono text-[11px] uppercase tracking-wide">
          <a href="/">Run your own analysis</a>
        </Button>
      </div>
    </motion.div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-mono text-lg font-medium tabular-nums text-foreground">
        {value}<span className="ml-0.5 text-xs text-muted-foreground">/100</span>
      </p>
    </div>
  );
}

function SkillCol({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "primary" | "destructive" | "amber";
}) {
  const toneClass =
    tone === "primary"
      ? "border-primary/25 bg-primary/5 text-primary"
      : tone === "destructive"
      ? "border-destructive/25 bg-destructive/5 text-destructive"
      : "border-[oklch(0.65_0.16_50_/_0.3)] bg-[oklch(0.65_0.16_50_/_0.06)] text-[oklch(0.5_0.16_50)]";
  return (
    <div>
      <p className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        {title} ({items.length})
      </p>
      {items.length === 0 ? (
        <p className="text-xs italic text-muted-foreground">—</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.map((s, i) => (
            <span key={i} className={`rounded-full border px-2.5 py-1 text-xs font-medium ${toneClass}`}>
              {s}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
