"use client";

import { motion } from "framer-motion";

interface ScoreBarProps {
  label: string;
  score: number;
  description?: string;
  delay?: number;
}

function barColor(score: number) {
  if (score >= 80) return "var(--primary)";
  if (score >= 65) return "oklch(0.62 0.13 60)";
  if (score >= 45) return "oklch(0.65 0.16 50)";
  return "oklch(0.58 0.2 25)";
}

export function ScoreBar({ label, score, description, delay = 0 }: ScoreBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const color = barColor(clamped);

  return (
    <div className="group">
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-foreground">{label}</span>
          {description && (
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {description}
            </span>
          )}
        </div>
        <span className="font-mono text-sm tabular-nums text-foreground">
          {clamped}
          <span className="text-muted-foreground">/100</span>
        </span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <motion.div
          className="h-full rounded-full"
          style={{ background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${clamped}%` }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay }}
        />
      </div>
    </div>
  );
}
