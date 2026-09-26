"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  GitCompare,
  X,
  Loader2,
  Check,
  Minus,
  ArrowUp,
  ArrowDown,
  Minus as MinusIcon,
} from "lucide-react";
import type { AnalysisResult } from "@/lib/types";
import type { HistoryItem } from "./history-list";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

interface ComparisonPanelProps {
  history: HistoryItem[];
  onClose: () => void;
}

interface FullReport {
  id: string;
  createdAt: string;
  analysis: AnalysisResult;
}

export function ComparisonPanel({ history, onClose }: ComparisonPanelProps) {
  const [leftId, setLeftId] = useState<string>("");
  const [rightId, setRightId] = useState<string>("");
  const [left, setLeft] = useState<FullReport | null>(null);
  const [right, setRight] = useState<FullReport | null>(null);
  const [loadingLeft, setLoadingLeft] = useState(false);
  const [loadingRight, setLoadingRight] = useState(false);

  // Pre-select the two most recent
  useEffect(() => {
    if (history.length >= 2 && !leftId && !rightId) {
      setLeftId(history[history.length - 1].id); // older (chronological order: list is desc, so last is oldest)
      setRightId(history[0].id); // newest
    } else if (history.length >= 1 && !leftId) {
      setLeftId(history[0].id);
    }
  }, [history, leftId, rightId]);

  const loadReport = useCallback(
    async (id: string, side: "left" | "right") => {
      if (!id) return;
      if (side === "left") setLoadingLeft(true);
      else setLoadingRight(true);
      try {
        const res = await fetch(`/api/reports/${id}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed");
        const report: FullReport = {
          id: data.id,
          createdAt: data.createdAt,
          analysis: data.analysis,
        };
        if (side === "left") setLeft(report);
        else setRight(report);
      } catch (err) {
        toast.error("Failed to load report", {
          description: err instanceof Error ? err.message : undefined,
        });
      } finally {
        if (side === "left") setLoadingLeft(false);
        else setLoadingRight(false);
      }
    },
    []
  );

  useEffect(() => {
    if (leftId) loadReport(leftId, "left");
    else setLeft(null);
  }, [leftId, loadReport]);

  useEffect(() => {
    if (rightId && rightId !== leftId) loadReport(rightId, "right");
    else if (rightId === leftId) setRight(null);
    else setRight(null);
  }, [rightId, leftId, loadReport]);

  const bothReady = left && right && left.id !== right.id;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3 }}
      className="space-y-5 rounded-lg border border-border/60 bg-background p-5 sm:p-7"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/60 pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Step 08 — Comparison
          </p>
          <h3 className="mt-1.5 font-serif text-lg italic text-foreground">
            Side-by-side diff
          </h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          className="h-8 gap-1.5 font-mono text-[11px] uppercase tracking-wide text-muted-foreground hover:text-foreground"
        >
          <X className="h-3 w-3" />
          Close
        </Button>
      </div>

      {/* Pickers */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
        <ReportPicker
          label="A"
          value={leftId}
          onChange={setLeftId}
          options={history}
        />
        <div className="hidden items-center justify-center sm:flex">
          <GitCompare className="h-5 w-5 text-primary" />
        </div>
        <ReportPicker
          label="B"
          value={rightId}
          onChange={setRightId}
          options={history}
        />
      </div>

      {/* Comparison content */}
      {!bothReady ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border/70 bg-muted/20 px-6 py-14 text-center">
          <GitCompare className="h-5 w-5 text-muted-foreground/50" />
          <p className="mt-3 font-serif text-sm italic text-foreground/70">
            {history.length < 2
              ? "Need at least 2 reports to compare"
              : "Select two different reports above"}
          </p>
        </div>
      ) : (
        <ComparisonGrid left={left!} right={right!} />
      )}
    </motion.div>
  );
}

function ReportPicker({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: HistoryItem[];
}) {
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary/10 text-[9px] font-bold text-primary">
          {label}
        </span>
        Report
      </label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-9 w-full gap-1.5 rounded-md border-border/60 text-sm">
          <SelectValue placeholder="Pick a report…" />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.id} value={o.id} className="text-sm">
              <span className="truncate">{o.fileName}</span>
              <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                · {o.atsScore}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function ComparisonGrid({ left, right }: { left: FullReport; right: FullReport }) {
  const l = left.analysis;
  const r = right.analysis;

  const scoreRows: { label: string; left: number; right: number }[] = [
    { label: "ATS Score", left: l.atsScore, right: r.atsScore },
    { label: "Overall", left: l.overallScore, right: r.overallScore },
    { label: "Content", left: l.scores.content, right: r.scores.content },
    { label: "Format", left: l.scores.format, right: r.scores.format },
    { label: "Keywords", left: l.scores.keyword, right: r.scores.keyword },
    { label: "Impact", left: l.scores.impact, right: r.scores.impact },
  ];

  return (
    <div className="space-y-5">
      {/* Score delta table */}
      <div className="overflow-hidden rounded-md border border-border/60">
        <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 bg-muted/30 px-4 py-2.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>Dimension</span>
          <span className="text-right">A</span>
          <span className="text-center">Δ</span>
          <span className="text-right">B</span>
        </div>
        <div className="divide-y divide-border/60">
          {scoreRows.map((row) => {
            const delta = row.right - row.left;
            const TrendIcon = delta > 0 ? ArrowUp : delta < 0 ? ArrowDown : MinusIcon;
            const trendColor =
              delta > 0 ? "text-primary" : delta < 0 ? "text-destructive" : "text-muted-foreground";
            return (
              <div
                key={row.label}
                className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 px-4 py-3"
              >
                <span className="text-sm text-foreground">{row.label}</span>
                <span className="text-right font-mono text-sm tabular-nums text-foreground/70">
                  {row.left}
                </span>
                <span className={`flex items-center justify-center gap-0.5 font-mono text-sm tabular-nums ${trendColor}`}>
                  <TrendIcon className="h-3 w-3" />
                  {delta > 0 ? `+${delta}` : delta}
                </span>
                <span className="text-right font-mono text-base font-medium tabular-nums text-foreground">
                  {row.right}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Side-by-side summary + strengths/weaknesses */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SideCard report={left} sideLabel="A" />
        <SideCard report={right} sideLabel="B" />
      </div>

      {/* Skills overlap */}
      <SkillsDiff left={l} right={r} />
    </div>
  );
}

function SideCard({ report, sideLabel }: { report: FullReport; sideLabel: string }) {
  const a = report.analysis;
  return (
    <div className="rounded-md border border-border/60 bg-card p-4">
      <div className="mb-3 flex items-center justify-between border-b border-border/60 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
            {sideLabel}
          </span>
          <span className="truncate text-sm font-medium text-foreground">
            {a.fileName}
          </span>
        </div>
        <span className="font-mono text-xs tabular-nums text-primary">
          {a.atsScore}
        </span>
      </div>
      <p className="mb-3 font-serif text-[13px] italic leading-snug text-foreground/85">
        {a.summary}
      </p>
      <div className="space-y-2.5">
        <div>
          <p className="mb-1 font-mono text-[9px] uppercase tracking-wider text-primary">
            Strengths
          </p>
          <ul className="space-y-1">
            {a.strengths.slice(0, 3).map((s, i) => (
              <li key={i} className="flex gap-1.5 text-xs text-foreground/80">
                <Check className="mt-0.5 h-2.5 w-2.5 shrink-0 text-primary" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-1 font-mono text-[9px] uppercase tracking-wider text-destructive">
            Weaknesses
          </p>
          <ul className="space-y-1">
            {a.weaknesses.slice(0, 3).map((s, i) => (
              <li key={i} className="flex gap-1.5 text-xs text-foreground/80">
                <X className="mt-0.5 h-2.5 w-2.5 shrink-0 text-destructive" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function SkillsDiff({ left, right }: { left: AnalysisResult; right: AnalysisResult }) {
  const leftSet = new Set(left.skills.present.map((s) => s.toLowerCase()));
  const rightSet = new Set(right.skills.present.map((s) => s.toLowerCase()));
  const shared = left.skills.present.filter((s) => rightSet.has(s.toLowerCase()));
  const onlyLeft = left.skills.present.filter((s) => !rightSet.has(s.toLowerCase()));
  const onlyRight = right.skills.present.filter((s) => !leftSet.has(s.toLowerCase()));

  return (
    <div className="rounded-md border border-border/60 bg-card p-4">
      <div className="mb-3 flex items-center justify-between border-b border-border/60 pb-2.5">
        <h4 className="font-serif text-sm italic text-foreground">Skills overlap</h4>
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
          {shared.length} shared · {onlyLeft.length} only A · {onlyRight.length} only B
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SkillCol title="Only in A" items={onlyLeft} tone="amber" />
        <SkillCol title="Shared" items={shared} tone="primary" icon={Check} />
        <SkillCol title="Only in B" items={onlyRight} tone="amber" />
      </div>
    </div>
  );
}

function SkillCol({
  title,
  items,
  tone,
  icon: Icon,
}: {
  title: string;
  items: string[];
  tone: "primary" | "amber";
  icon?: React.ComponentType<{ className?: string }>;
}) {
  const toneClass =
    tone === "primary"
      ? "border-primary/25 bg-primary/5 text-primary"
      : "border-[oklch(0.65_0.16_50_/_0.3)] bg-[oklch(0.65_0.16_50_/_0.06)] text-[oklch(0.5_0.16_50)]";
  return (
    <div>
      <p className="mb-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
        {title} ({items.length})
      </p>
      {items.length === 0 ? (
        <p className="text-xs italic text-muted-foreground">—</p>
      ) : (
        <div className="flex flex-wrap gap-1">
          {items.map((s, i) => (
            <span
              key={i}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${toneClass}`}
            >
              {Icon && <Icon className="h-2 w-2" />}
              {s}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
