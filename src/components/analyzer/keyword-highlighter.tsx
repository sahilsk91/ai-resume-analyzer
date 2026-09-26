"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { FileText, Type } from "lucide-react";
import { cn } from "@/lib/utils";

interface KeywordHighlighterProps {
  resumeText: string;
  fileName: string;
  wordCount: number;
  skills: {
    present: string[];
    missing: string[];
    recommended: string[];
  };
}

type FilterMode = "all" | "present" | "missing" | "recommended";

interface Segment {
  text: string;
  type: "plain" | "present" | "missing" | "recommended";
  matched: string;
}

// Tokenize the text, escape regex special chars in skills, and find all matches.
function buildHighlightedSegments(
  text: string,
  skills: { present: string[]; missing: string[]; recommended: string[] }
): Segment[] {
  // Build a map of lowercase skill -> type, longest first so e.g. "TypeScript" beats "Type"
  const entries: { word: string; type: "present" | "missing" | "recommended" }[] = [
    ...skills.present.map((word) => ({ word, type: "present" as const })),
    ...skills.missing.map((word) => ({ word, type: "missing" as const })),
    ...skills.recommended.map((word) => ({ word, type: "recommended" as const })),
  ].filter((e) => e.word.trim().length >= 2);

  // Sort by length desc so longer matches take precedence
  entries.sort((a, b) => b.word.length - a.word.length);

  if (entries.length === 0) {
    return [{ text, type: "plain", matched: "" }];
  }

  // Build a single combined regex (word-boundary aware, case-insensitive)
  const escaped = entries.map((e) => escapeRegex(e.word));
  const pattern = new RegExp(`\\b(${escaped.join("|")})\\b`, "gi");

  const segments: Segment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;

    if (start > lastIndex) {
      segments.push({ text: text.slice(lastIndex, start), type: "plain", matched: "" });
    }

    // Look up the type by exact (case-insensitive) match
    const matchedWord = match[0];
    const entry = entries.find(
      (e) => e.word.toLowerCase() === matchedWord.toLowerCase()
    );
    segments.push({
      text: matchedWord,
      type: entry?.type ?? "plain",
      matched: entry?.word ?? matchedWord,
    });
    lastIndex = end;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), type: "plain", matched: "" });
  }

  return segments;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const TYPE_STYLES = {
  plain: "",
  present:
    "rounded px-1 -mx-1 bg-primary/10 text-primary border-b-2 border-primary/40 font-medium",
  missing:
    "rounded px-1 -mx-1 bg-destructive/10 text-destructive border-b-2 border-destructive/40 line-through decoration-destructive/60",
  recommended:
    "rounded px-1 -mx-1 bg-[oklch(0.65_0.16_50_/_0.12)] text-[oklch(0.45_0.16_50)] border-b-2 border-[oklch(0.65_0.16_50_/_0.5)]",
} as const;

const FILTERS: { id: FilterMode; label: string; dot: string; tone: string }[] = [
  { id: "all", label: "All", dot: "bg-muted-foreground", tone: "text-foreground" },
  { id: "present", label: "Present", dot: "bg-primary", tone: "text-primary" },
  { id: "missing", label: "Missing", dot: "bg-destructive", tone: "text-destructive" },
  {
    id: "recommended",
    label: "Recommended",
    dot: "bg-[oklch(0.65_0.16_50)]",
    tone: "text-[oklch(0.45_0.16_50)]",
  },
];

export function KeywordHighlighter({
  resumeText,
  fileName,
  wordCount,
  skills,
}: KeywordHighlighterProps) {
  const [filter, setFilter] = useState<FilterMode>("all");

  const segments = useMemo(
    () => buildHighlightedSegments(resumeText, skills),
    [resumeText, skills]
  );

  const counts = useMemo(() => {
    let present = 0,
      missing = 0,
      recommended = 0;
    for (const s of segments) {
      if (s.type === "present") present++;
      else if (s.type === "missing") missing++;
      else if (s.type === "recommended") recommended++;
    }
    return { present, missing, recommended };
  }, [segments]);

  const shouldShow = (type: Segment["type"]) =>
    filter === "all" || type === filter || type === "plain";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Step 07 — ATS Keyword map
          </p>
          <h3 className="mt-1.5 font-serif text-lg italic text-foreground">
            Your résumé, annotated
          </h3>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
          <FileText className="h-3 w-3" />
          <span className="max-w-[160px] truncate">{fileName}</span>
          <span>·</span>
          <Type className="h-3 w-3" />
          {wordCount.toLocaleString()} words
        </div>
      </div>

      {/* Filter legend */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          const count =
            f.id === "all"
              ? segments.filter((s) => s.type !== "plain").length
              : f.id === "present"
              ? counts.present
              : f.id === "missing"
              ? counts.missing
              : counts.recommended;
          return (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-all",
                active
                  ? "border-border bg-card text-foreground shadow-sm"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", f.dot)} />
              <span className="font-mono text-[10px] uppercase tracking-wider">
                {f.label}
              </span>
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Annotated résumé */}
      <div className="overflow-hidden rounded-lg border border-border/60 bg-card">
        <div className="flex items-center justify-between border-b border-border/60 bg-muted/30 px-4 py-2.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Annotated résumé text
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">
            {filter === "all"
              ? "Showing all highlights"
              : `Filtered: ${filter}`}
          </span>
        </div>
        <motion.div
          key={filter}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
          className="max-h-[480px] overflow-y-auto scroll-thin px-5 py-5"
        >
          <pre className="whitespace-pre-wrap break-words font-mono text-[12.5px] leading-relaxed text-foreground/85">
            {segments.map((seg, i) =>
              shouldShow(seg.type) ? (
                <span key={i} className={TYPE_STYLES[seg.type]}>
                  {seg.text}
                </span>
              ) : (
                <span key={i} className="text-muted-foreground/40">
                  {seg.text}
                </span>
              )
            )}
          </pre>
        </motion.div>
      </div>

      {/* Hint footer */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          Present — already in your résumé
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-destructive" />
          Missing — expected for the role, absent here
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.65_0.16_50)]" />
          Recommended — worth adding to compete
        </span>
      </div>
    </div>
  );
}
