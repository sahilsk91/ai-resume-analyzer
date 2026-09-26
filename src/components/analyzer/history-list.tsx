"use client";

import { motion, AnimatePresence } from "framer-motion";
import { FileText, Trash2, ChevronRight, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

export interface HistoryItem {
  id: string;
  fileName: string;
  atsScore: number;
  overallScore: number;
  summary: string;
  createdAt: string;
}

interface HistoryListProps {
  items: HistoryItem[];
  activeId: string | null;
  loadingId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

function scoreTone(score: number) {
  if (score >= 80) return "text-primary";
  if (score >= 65) return "text-[oklch(0.55_0.13_60)]";
  if (score >= 45) return "text-[oklch(0.6_0.16_50)]";
  return "text-destructive";
}

function scoreDot(score: number) {
  if (score >= 80) return "bg-primary";
  if (score >= 65) return "bg-[oklch(0.62_0.13_60)]";
  if (score >= 45) return "bg-[oklch(0.65_0.16_50)]";
  return "bg-destructive";
}

export function HistoryList({
  items,
  activeId,
  loadingId,
  onSelect,
  onDelete,
}: HistoryListProps) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border/70 bg-muted/20 px-6 py-12 text-center">
        <Inbox className="h-5 w-5 text-muted-foreground" />
        <p className="mt-3 font-serif text-sm italic text-foreground/70">
          No analyses yet
        </p>
        <p className="mt-1 max-w-[220px] text-xs text-muted-foreground">
          Your past resume reports will appear here for quick re-reading.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.length >= 2 && <TrendCard items={items} />}
      <div className="rounded-lg border border-border/60 bg-card">
      <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
        <h3 className="font-serif text-sm italic text-foreground">Recent reports</h3>
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
          {items.length} {items.length === 1 ? "entry" : "entries"}
        </span>
      </div>
      <ScrollArea className="max-h-[420px] scroll-thin">
        <ul className="divide-y divide-border/60">
          <AnimatePresence initial={false}>
            {items.map((item) => {
              const isActive = item.id === activeId;
              const isLoading = item.id === loadingId;
              return (
                <motion.li
                  key={item.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, height: 0 }}
                  className={cn(
                    "group relative",
                    isActive && "bg-accent/40"
                  )}
                >
                  <button
                    onClick={() => onSelect(item.id)}
                    disabled={isLoading}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/30 disabled:opacity-50"
                  >
                    <span
                      className={cn(
                        "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                        scoreDot(item.atsScore)
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <FileText className="h-3 w-3 shrink-0 text-muted-foreground" />
                          <span className="truncate text-sm font-medium text-foreground">
                            {item.fileName}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "shrink-0 font-mono text-sm font-medium tabular-nums",
                            scoreTone(item.atsScore)
                          )}
                        >
                          {item.atsScore}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {item.summary}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground/80">
                        <span>
                          {new Date(item.createdAt).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                        <span>·</span>
                        <span>{new Date(item.createdAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                    </div>
                    <ChevronRight
                      className={cn(
                        "mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground transition-all",
                        isActive ? "opacity-100" : "opacity-0 group-hover:opacity-70"
                      )}
                    />
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(item.id);
                    }}
                    className="absolute right-1 top-1 h-6 w-6 opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                    aria-label="Delete report"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </ScrollArea>
      </div>
    </div>
  );
}

function TrendCard({ items }: { items: HistoryItem[] }) {
  // Chronological order (oldest -> newest) for the sparkline
  const chrono = [...items].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  const scores = chrono.map((i) => i.atsScore);
  const w = 280;
  const h = 56;
  const pad = 4;
  const min = Math.min(...scores, 0);
  const max = Math.max(...scores, 100);
  const range = max - min || 1;
  const stepX = (w - pad * 2) / Math.max(scores.length - 1, 1);

  const points = scores.map((s, i) => {
    const x = pad + i * stepX;
    const y = pad + (h - pad * 2) * (1 - (s - min) / range);
    return [x, y] as const;
  });

  const linePath = points
    .map((p, i) => (i === 0 ? `M ${p[0]},${p[1]}` : `L ${p[0]},${p[1]}`))
    .join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1][0]},${h} L ${points[0][0]},${h} Z`;

  const first = scores[0];
  const last = scores[scores.length - 1];
  const delta = last - first;
  const trendUp = delta > 0;
  const trendDown = delta < 0;
  const trendColor = trendUp ? "var(--primary)" : trendDown ? "oklch(0.58 0.2 25)" : "var(--muted-foreground)";
  const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  const best = Math.max(...scores);

  return (
    <div className="rounded-lg border border-border/60 bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-serif text-sm italic text-foreground">ATS trend</h3>
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
          {scores.length} {scores.length === 1 ? "report" : "reports"}
        </span>
      </div>
      <svg width="100%" viewBox={`0 0 ${w} ${h}`} className="block" preserveAspectRatio="none">
        <defs>
          <linearGradient id="trend-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.18" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#trend-grad)" />
        <path
          d={linePath}
          fill="none"
          stroke={trendColor}
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p[0]}
            cy={p[1]}
            r={i === points.length - 1 ? 3 : 2}
            fill={i === points.length - 1 ? "var(--primary)" : "var(--muted-foreground)"}
            stroke="var(--card)"
            strokeWidth="1"
          />
        ))}
      </svg>
      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
        <div className="flex items-baseline gap-1">
          <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Δ</span>
          <span
            className="font-mono text-xs tabular-nums"
            style={{ color: trendColor }}
          >
            {delta > 0 ? "+" : ""}
            {delta}
          </span>
        </div>
        <div className="flex items-baseline gap-1">
          <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">avg</span>
          <span className="font-mono text-xs tabular-nums text-foreground">{avg}</span>
        </div>
        <div className="flex items-baseline gap-1">
          <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">best</span>
          <span className="font-mono text-xs tabular-nums text-primary">{best}</span>
        </div>
      </div>
    </div>
  );
}
