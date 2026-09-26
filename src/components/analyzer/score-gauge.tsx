"use client";

import { motion } from "framer-motion";

interface ScoreGaugeProps {
  score: number;
  label?: string;
  sublabel?: string;
  size?: number;
}

function scoreColor(score: number) {
  if (score >= 80) return { stroke: "var(--primary)", text: "text-primary", label: "Excellent" };
  if (score >= 65) return { stroke: "oklch(0.62 0.13 60)", text: "text-[oklch(0.55_0.13_60)]", label: "Good" };
  if (score >= 45) return { stroke: "oklch(0.65 0.16 50)", text: "text-[oklch(0.6_0.16_50)]", label: "Fair" };
  return { stroke: "oklch(0.58 0.2 25)", text: "text-destructive", label: "Needs work" };
}

export function ScoreGauge({
  score,
  label = "ATS Score",
  sublabel,
  size = 200,
}: ScoreGaugeProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const color = scoreColor(clamped);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        className="-rotate-90"
        viewBox={`0 0 ${size} ${size}`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color.stroke}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.span
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.4 }}
          className={`font-mono text-5xl font-medium tabular-nums tracking-tight ${color.text}`}
        >
          {clamped}
        </motion.span>
        <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          / 100
        </span>
        <span className="mt-2 font-serif text-sm italic text-foreground/70">{label}</span>
        {sublabel && (
          <span className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}
