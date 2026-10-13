"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Target,
  Loader2,
  Check,
  X,
  AlertTriangle,
  TrendingUp,
  Briefcase,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

interface SavedJD {
  id: string;
  title: string;
  company: string | null;
  content: string;
}

interface MatchResult {
  overallFit: number;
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

interface RoleMatchPanelProps {
  reportId: string;
  reportJobDescription?: string;
  resumeText?: string;
}

interface ScoreGaugeMiniProps {
  value: number;
  label: string;
  size?: number;
}

function ScoreGaugeMini({ value, label, size = 88 }: ScoreGaugeMiniProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const color =
    clamped >= 75 ? "var(--primary)" :
    clamped >= 50 ? "oklch(0.62 0.13 60)" :
    clamped >= 30 ? "oklch(0.65 0.16 50)" :
    "oklch(0.58 0.2 25)";
  const textColor =
    clamped >= 75 ? "text-primary" :
    clamped >= 50 ? "text-[oklch(0.55_0.13_60)]" :
    clamped >= 30 ? "text-[oklch(0.6_0.16_50)]" :
    "text-destructive";

  return (
    <div className="flex flex-col items-center" style={{ width: size }}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" viewBox={`0 0 ${size} ${size}`}>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`font-mono text-xl font-medium tabular-nums ${textColor}`}>
            {clamped}
          </span>
        </div>
      </div>
      <span className="mt-1.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
    </div>
  );
}

export function RoleMatchPanel({ reportId, reportJobDescription, resumeText }: RoleMatchPanelProps) {
  const [savedJDs, setSavedJDs] = useState<SavedJD[]>([]);
  const [selectedJdId, setSelectedJdId] = useState<string>("");
  const [loadingJDs, setLoadingJDs] = useState(true);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [usedSource, setUsedSource] = useState<string>("");

  const loadJDs = useCallback(async () => {
    try {
      const res = await fetch("/api/job-descriptions", { cache: "no-store" });
      const data = await res.json();
      if (data.jobDescriptions) {
        setSavedJDs(data.jobDescriptions);
        if (data.jobDescriptions.length > 0) setSelectedJdId(data.jobDescriptions[0].id);
      }
    } catch {
      /* silent */
    } finally {
      setLoadingJDs(false);
    }
  }, []);

  useEffect(() => {
    loadJDs();
  }, [loadJDs]);

  const run = useCallback(async () => {
    setRunning(true);
    setResult(null);
    try {
      const body: Record<string, string> = {};
      if (selectedJdId) body.jobDescriptionId = selectedJdId;
      else if (reportJobDescription) body.jobDescription = reportJobDescription;
      if (resumeText) body.resumeText = resumeText;

      const res = await fetch(`/api/reports/${reportId}/role-match`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setResult(data.result);
      setUsedSource(data.jobDescription || "");
      toast.success("Role match scored", {
        description: `${data.result.overallFit}% overall fit`,
      });
    } catch (err) {
      toast.error("Role-match failed", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setRunning(false);
    }
  }, [selectedJdId, reportJobDescription, resumeText, reportId]);

  const canRun = (selectedJdId || reportJobDescription) && !running;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Step 10 — Role match
          </p>
          <h3 className="mt-1.5 font-serif text-lg italic text-foreground">
            How well do you fit this role?
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {savedJDs.length > 0 && (
            <Select value={selectedJdId} onValueChange={setSelectedJdId}>
              <SelectTrigger className="h-8 w-[180px] gap-1.5 rounded-md border-border/60 font-mono text-[11px]">
                <SelectValue placeholder="Pick a JD…" />
              </SelectTrigger>
              <SelectContent>
                {savedJDs.map((jd) => (
                  <SelectItem key={jd.id} value={jd.id} className="text-sm">
                    <span className="truncate">{jd.title}</span>
                    {jd.company && (
                      <span className="ml-1 font-mono text-[10px] text-muted-foreground">
                        · {jd.company}
                      </span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button
            onClick={run}
            disabled={!canRun}
            size="sm"
            className="h-8 gap-1.5 rounded-md font-mono text-[11px] uppercase tracking-wide"
          >
            {running ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Scoring…
              </>
            ) : (
              <>
                <Target className="h-3.5 w-3.5" />
                Score fit
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Source hint */}
      {!result && !running && (
        <div className="flex items-center gap-2 rounded-md border border-border/60 bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
          <Briefcase className="h-3 w-3" />
          {selectedJdId
            ? `Will score against: ${savedJDs.find((j) => j.id === selectedJdId)?.title ?? "selected JD"}`
            : reportJobDescription
            ? "Will score against the job description attached to this report"
            : "No job description available — save one in the Library or attach one to the résumé."}
        </div>
      )}

      {running && (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border/70 bg-muted/20 py-14">
          <div className="relative h-12 w-12">
            <motion.div
              className="absolute inset-0 rounded-full border-2 border-muted"
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            />
            <motion.div
              className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary"
              animate={{ rotate: -360 }}
              transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
            />
          </div>
          <p className="mt-4 font-serif text-base italic text-foreground/80">
            Cross-referencing résumé against the role…
          </p>
        </div>
      )}

      <AnimatePresence mode="wait">
        {result && !running && (
          <motion.div
            key="result"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-5"
          >
            {/* Overall + sub-scores */}
            <div className="rounded-lg border border-border/60 bg-gradient-to-br from-card via-card to-muted/30 p-5 sm:p-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-5 sm:gap-3">
                <div className="col-span-2 flex flex-col items-center justify-center border-b border-border/60 pb-4 sm:col-span-1 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-3">
                  <ScoreGaugeMini value={result.overallFit} label="Overall Fit" size={110} />
                </div>
                <ScoreGaugeMini value={result.skillsFit} label="Skills" />
                <ScoreGaugeMini value={result.experienceFit} label="Experience" />
                <ScoreGaugeMini value={result.seniorityFit} label="Seniority" />
                <ScoreGaugeMini value={result.keywordFit} label="Keywords" />
              </div>
            </div>

            {/* Verdict */}
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                The verdict
              </p>
              <p className="mt-2 font-serif text-base leading-snug text-foreground text-pretty sm:text-lg">
                <span className="text-primary">“</span>
                {result.summary}
                <span className="text-primary">”</span>
              </p>
            </div>

            {/* Highlights / Concerns */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-md border border-primary/25 bg-primary/5 p-4">
                <h4 className="mb-3 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-primary">
                  <TrendingUp className="h-3 w-3" />
                  Highlights for this role
                </h4>
                <ul className="space-y-2">
                  {result.highlights.length === 0 && (
                    <li className="text-xs italic text-muted-foreground">None flagged.</li>
                  )}
                  {result.highlights.map((h, i) => (
                    <li key={i} className="flex gap-1.5 text-xs leading-relaxed text-foreground/85">
                      <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-md border border-destructive/25 bg-destructive/5 p-4">
                <h4 className="mb-3 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-destructive">
                  <AlertTriangle className="h-3 w-3" />
                  Concerns for this role
                </h4>
                <ul className="space-y-2">
                  {result.concerns.length === 0 && (
                    <li className="text-xs italic text-muted-foreground">None flagged.</li>
                  )}
                  {result.concerns.map((c, i) => (
                    <li key={i} className="flex gap-1.5 text-xs leading-relaxed text-foreground/85">
                      <X className="mt-0.5 h-3 w-3 shrink-0 text-destructive" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Matched / Missing skills */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-primary">
                  Matched skills ({result.matchedSkills.length})
                </p>
                {result.matchedSkills.length === 0 ? (
                  <p className="text-xs italic text-muted-foreground">—</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {result.matchedSkills.map((s, i) => (
                      <span key={i} className="rounded-full border border-primary/25 bg-primary/5 px-2.5 py-1 text-xs font-medium text-primary">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-destructive">
                  Missing skills ({result.missingSkills.length})
                </p>
                {result.missingSkills.length === 0 ? (
                  <p className="text-xs italic text-muted-foreground">—</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {result.missingSkills.map((s, i) => (
                      <span key={i} className="rounded-full border border-destructive/25 bg-destructive/5 px-2.5 py-1 text-xs font-medium text-destructive">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {usedSource && (
              <p className="border-t border-border/60 pt-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Scored against: {usedSource}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
