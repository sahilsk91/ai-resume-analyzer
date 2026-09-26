"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { Gauge, TrendingUp } from "lucide-react";

interface KeywordDensityProps {
  resumeText: string;
  skills: {
    present: string[];
    missing: string[];
    recommended: string[];
  };
}

interface DensityRow {
  skill: string;
  count: number;
  density: number; // count per 100 words
  status: "present" | "missing" | "recommended";
}

const STATUS_CONFIG = {
  present: { tone: "text-primary", bar: "var(--primary)", bg: "bg-primary/5", dot: "bg-primary" },
  missing: { tone: "text-destructive", bar: "oklch(0.58 0.2 25)", bg: "bg-destructive/5", dot: "bg-destructive" },
  recommended: {
    tone: "text-[oklch(0.45_0.16_50)]",
    bar: "oklch(0.65 0.16 50)",
    bg: "bg-[oklch(0.65_0.16_50_/_0.06)]",
    dot: "bg-[oklch(0.65_0.16_50)]",
  },
} as const;

export function KeywordDensity({ resumeText, skills }: KeywordDensityProps) {
  const wordCount = useMemo(
    () => resumeText.trim().split(/\s+/).filter(Boolean).length,
    [resumeText]
  );

  const rows: DensityRow[] = useMemo(() => {
    const text = resumeText.toLowerCase();
    const all = [
      ...skills.present.map((s) => ({ skill: s, status: "present" as const })),
      ...skills.missing.map((s) => ({ skill: s, status: "missing" as const })),
      ...skills.recommended.map((s) => ({ skill: s, status: "recommended" as const })),
    ];

    return all
      .map(({ skill, status }) => {
        const needle = skill.toLowerCase();
        // Count word-boundary occurrences
        const re = new RegExp(`\\b${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g");
        const count = (text.match(re) || []).length;
        const density = wordCount > 0 ? (count / wordCount) * 100 : 0;
        return { skill, count, density, status };
      })
      .filter((r) => r.status === "present" ? r.count > 0 : true) // present: show only if actually found; missing/recommended: always show (count=0)
      .sort((a, b) => {
        // Sort: present (desc by count), then missing, then recommended
        const order = (s: string) => (s === "present" ? 0 : s === "missing" ? 1 : 2);
        const o = order(a.status) - order(b.status);
        if (o !== 0) return o;
        return b.count - a.count;
      });
  }, [resumeText, skills, wordCount]);

  // Aggregate stats
  const stats = useMemo(() => {
    const present = rows.filter((r) => r.status === "present");
    const missing = rows.filter((r) => r.status === "missing");
    const recommended = rows.filter((r) => r.status === "recommended");
    const totalMentions = present.reduce((s, r) => s + r.count, 0);
    const avgDensity = present.length > 0 ? present.reduce((s, r) => s + r.density, 0) / present.length : 0;
    const maxDensity = Math.max(0.5, ...rows.map((r) => r.density));
    return {
      presentCount: present.length,
      missingCount: missing.length,
      recommendedCount: recommended.length,
      totalMentions,
      avgDensity,
      maxDensity,
    };
  }, [rows]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Step 11 — Density meter
          </p>
          <h3 className="mt-1.5 font-serif text-lg italic text-foreground">
            How often each keyword appears
          </h3>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
          <Gauge className="h-3 w-3" />
          {wordCount.toLocaleString()} words scanned
        </div>
      </div>

      {/* Aggregate stats */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border/60 bg-border/60 sm:grid-cols-4">
        <StatCell label="Mentions" value={String(stats.totalMentions)} accent="text-foreground" />
        <StatCell
          label="Avg density"
          value={`${stats.avgDensity.toFixed(2)}%`}
          accent={stats.avgDensity >= 0.5 ? "text-primary" : "text-[oklch(0.6_0.16_50)]"}
        />
        <StatCell label="Present" value={String(stats.presentCount)} accent="text-primary" dot="bg-primary" />
        <StatCell
          label="Missing"
          value={String(stats.missingCount)}
          accent="text-destructive"
          dot="bg-destructive"
        />
      </div>

      {/* Density bars */}
      <div className="overflow-hidden rounded-lg border border-border/60 bg-card">
        <div className="flex items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-2.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Per-keyword frequency
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">
            {rows.length} keywords
          </span>
        </div>
        <div className="max-h-[460px] overflow-y-auto scroll-thin">
          {rows.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm italic text-muted-foreground">
              No skills to analyze for this report.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {rows.map((r, i) => {
                const cfg = STATUS_CONFIG[r.status];
                const widthPct = (r.density / stats.maxDensity) * 100;
                return (
                  <li
                    key={`${r.skill}-${i}`}
                    className={`flex items-center gap-3 px-4 py-2.5 transition-colors hover:${cfg.bg}`}
                  >
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${cfg.dot}`} />
                    <span className="w-32 shrink-0 truncate text-xs font-medium text-foreground sm:w-40">
                      {r.skill}
                    </span>
                    <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ background: cfg.bar }}
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(2, widthPct)}%` }}
                        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: i * 0.02 }}
                      />
                    </div>
                    <span className={`w-12 shrink-0 text-right font-mono text-[11px] tabular-nums ${cfg.tone}`}>
                      {r.count}
                    </span>
                    <span className="hidden w-16 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted-foreground sm:inline">
                      {r.density.toFixed(2)}%
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Hint footer */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          Found in your résumé (higher bar = more frequent)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-destructive" />
          Expected for the role but absent
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.65_0.16_50)]" />
          Recommended additions
        </span>
      </div>
    </div>
  );
}

function StatCell({
  label,
  value,
  accent,
  dot,
}: {
  label: string;
  value: string;
  accent: string;
  dot?: string;
}) {
  return (
    <div className="bg-card px-4 py-3.5">
      <div className="flex items-center gap-1.5">
        {dot && <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />}
        <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
      </div>
      <p className={`mt-1 font-mono text-xl font-medium tabular-nums ${accent}`}>{value}</p>
    </div>
  );
}
