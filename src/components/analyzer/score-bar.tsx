"use client";

import { motion } from "framer-motion";
import { useState } from "react";

interface ScoreBarProps {
  label: string;
  score: number;
  description?: string;
  delay?: number;
}

function barGradient(score: number): { from: string; to: string; text: string } {
  if (score >= 80) return { from: "oklch(0.55 0.13 162)", to: "var(--primary)", text: "text-primary" };
  if (score >= 65) return { from: "oklch(0.7 0.14 70)", to: "oklch(0.6 0.13 60)", text: "text-[oklch(0.55_0.13_60)]" };
  if (score >= 45) return { from: "oklch(0.72 0.16 40)", to: "oklch(0.62 0.16 50)", text: "text-[oklch(0.6_0.16_50)]" };
  return { from: "oklch(0.68 0.21 22)", to: "oklch(0.55 0.2 25)", text: "text-destructive" };
}

export function ScoreBar({ label, score, description, delay = 0 }: ScoreBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const grad = barGradient(clamped);
  const [hovered, setHovered] = useState(false);
  const gradId = `grad-${label.toLowerCase().replace(/\s/g, "")}`;

  return (
    <div
      className="group"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-foreground">{label}</span>
          {description && (
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {description}
            </span>
          )}
        </div>
        <div className="flex items-baseline gap-1">
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: delay + 0.4 }}
            className={`font-mono text-base font-medium tabular-nums ${grad.text}`}
          >
            {clamped}
          </motion.span>
          <span className="font-mono text-xs text-muted-foreground">/100</span>
        </div>
      </div>
      <div className="relative mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
        <motion.div
          className="h-full rounded-full"
          style={{
            background: `linear-gradient(90deg, ${grad.from}, ${grad.to})`,
            boxShadow: hovered ? `0 0 0 1px ${grad.to}40` : "none",
          }}
          initial={{ width: 0 }}
          animate={{ width: `${clamped}%` }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay }}
        />
        {/* shimmer on hover */}
        {hovered && clamped > 0 && (
          <motion.span
            className="absolute top-0 h-full w-8 rounded-full bg-gradient-to-r from-transparent via-white/30 to-transparent"
            initial={{ left: "-10%" }}
            animate={{ left: `${clamped - 8}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
        )}
      </div>
      {hovered && (
        <motion.p
          initial={{ opacity: 0, y: -2 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-1.5 text-[11px] italic text-muted-foreground"
        >
          {verdictFor(clamped, label)}
        </motion.p>
      )}
    </div>
  );
}

function verdictFor(score: number, label: string): string {
  if (score >= 85) return `${label} is a clear strength — lead with it.`;
  if (score >= 70) return `${label} is solid; a few tweaks would make it shine.`;
  if (score >= 50) return `${label} is mediocre — the biggest room to grow here.`;
  return `${label} needs work before this résumé is competitive.`;
}
