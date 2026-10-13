"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageCircleQuestion,
  Loader2,
  Trash2,
  Sparkles,
  ChevronDown,
  Lightbulb,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { readCache, writeCache, prepKey } from "@/lib/local-cache";

interface Question {
  question: string;
  category: "behavioral" | "technical" | "experience" | "motivation" | "situational";
  why: string;
  suggestedApproach: string;
}

interface Set {
  id: string;
  questions: Question[];
  createdAt: string;
}

interface InterviewPrepPanelProps {
  reportId: string;
  resumeText?: string;
  jobDescription?: string;
  summary?: string;
}

const CATEGORY_CONFIG: Record<Question["category"], { label: string; tone: string; dot: string }> = {
  behavioral: { label: "Behavioral", tone: "text-[oklch(0.5_0.1_230)]", dot: "bg-[oklch(0.5_0.1_230)]" },
  technical: { label: "Technical", tone: "text-primary", dot: "bg-primary" },
  experience: { label: "Experience", tone: "text-[oklch(0.55_0.13_60)]", dot: "bg-[oklch(0.62_0.13_60)]" },
  motivation: { label: "Motivation", tone: "text-[oklch(0.5_0.16_300)]", dot: "bg-[oklch(0.5_0.14_300)]" },
  situational: { label: "Situational", tone: "text-[oklch(0.55_0.16_30)]", dot: "bg-[oklch(0.65_0.16_30)]" },
};

export function InterviewPrepPanel({ reportId, resumeText, jobDescription, summary }: InterviewPrepPanelProps) {
  const [sets, setSets] = useState<Set[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedQ, setExpandedQ] = useState<string | null>(null);

  const load = useCallback(async () => {
    const key = prepKey(reportId);
    const applyCached = () => {
      const cached = readCache<Set[]>(key);
      if (cached && cached.length > 0) {
        setSets(cached);
        setExpandedId(cached[0].id);
      }
    };
    try {
      const res = await fetch(`/api/reports/${reportId}/interview-prep`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.sets) {
        setSets(data.sets);
        if (data.sets[0]) setExpandedId(data.sets[0].id);
        writeCache(key, data.sets);
      } else {
        applyCached();
      }
    } catch {
      applyCached();
    } finally {
      setLoadingList(false);
    }
  }, [reportId]);

  useEffect(() => {
    load();
  }, [load]);

  const generate = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/${reportId}/interview-prep`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, jobDescription, summary }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed.");
      setSets((prev) => {
        const next = [{ ...data }, ...prev];
        writeCache(prepKey(reportId), next);
        return next;
      });
      setExpandedId(data.id);
      toast.success("Interview prep generated", {
        description: `${data.questions.length} questions`,
      });
    } catch (err) {
      toast.error("Could not generate prep", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [reportId, resumeText, jobDescription, summary]);

  const remove = useCallback(async (id: string) => {
    const prev = sets;
    const next = sets.filter((x) => x.id !== id);
    setSets(next);
    writeCache(prepKey(reportId), next);
    if (expandedId === id) setExpandedId(null);
    try {
      await fetch(`/api/reports/${reportId}/interview-prep?setId=${id}`, { method: "DELETE" });
      toast.success("Deleted");
    } catch {
      setSets(prev);
      writeCache(prepKey(reportId), prev);
      toast.error("Delete failed");
    }
  }, [sets, reportId, expandedId]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Step 05 — Interview prep
          </p>
          <h3 className="mt-1.5 font-serif text-lg italic text-foreground">
            Questions a sharp interviewer would ask you
          </h3>
        </div>
        <Button
          onClick={generate}
          disabled={loading}
          size="sm"
          className="h-8 gap-1.5 rounded-md font-mono text-[11px] uppercase tracking-wide"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Generating…
            </>
          ) : (
            <>
              <MessageCircleQuestion className="h-3.5 w-3.5" />
              Generate
            </>
          )}
        </Button>
      </div>

      {loadingList ? (
        <div className="flex items-center justify-center rounded-md border border-dashed border-border/70 bg-muted/20 py-12">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </div>
      ) : sets.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border/70 bg-muted/20 px-6 py-14 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-card">
            <MessageCircleQuestion className="h-4 w-4 text-primary" />
          </span>
          <p className="mt-4 font-serif text-base italic text-foreground/80">
            No prep sets yet
          </p>
          <p className="mt-1 max-w-[300px] text-xs text-muted-foreground">
            Generate a set of 8-10 interview questions tailored to your résumé. Each comes with why it&apos;s asked and how to answer.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <AnimatePresence initial={false}>
            {sets.map((set) => {
              const expanded = expandedId === set.id;
              return (
                <motion.div
                  key={set.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden rounded-md border border-border/60 bg-card"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setExpandedId(expanded ? null : set.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setExpandedId(expanded ? null : set.id);
                      }
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/30"
                  >
                    <div className="flex items-center gap-3">
                      <HelpCircle className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {set.questions.length} questions
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground/70">
                        {new Date(set.createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => { e.stopPropagation(); remove(set.id); }}
                        className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                        aria-label="Delete set"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`}
                      />
                    </div>
                  </div>
                  <AnimatePresence>
                    {expanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="border-t border-border/60"
                      >
                        <ol className="divide-y divide-border/60">
                          {set.questions.map((q, qi) => {
                            const cfg = CATEGORY_CONFIG[q.category] ?? CATEGORY_CONFIG.experience;
                            const qExpanded = expandedQ === `${set.id}-${qi}`;
                            return (
                              <li key={qi} className="px-4 py-3.5 sm:px-5">
                                <button
                                  onClick={() => setExpandedQ(qExpanded ? null : `${set.id}-${qi}`)}
                                  className="flex w-full items-start gap-3 text-left"
                                >
                                  <span className="mt-0.5 font-mono text-xs tabular-nums text-muted-foreground">
                                    {String(qi + 1).padStart(2, "0")}
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                                      <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                                        {cfg.label}
                                      </span>
                                    </div>
                                    <p className="mt-1 font-serif text-[15px] leading-snug text-foreground">
                                      {q.question}
                                    </p>
                                  </span>
                                  <ChevronDown
                                    className={`mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${qExpanded ? "rotate-180" : ""}`}
                                  />
                                </button>
                                <AnimatePresence>
                                  {qExpanded && (
                                    <motion.div
                                      initial={{ height: 0, opacity: 0 }}
                                      animate={{ height: "auto", opacity: 1 }}
                                      exit={{ height: 0, opacity: 0 }}
                                      className="overflow-hidden"
                                    >
                                      <div className="ml-8 mt-3 space-y-2.5 border-l-2 border-border/50 pl-4">
                                        <div>
                                          <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                                            Why you&apos;ll be asked
                                          </p>
                                          <p className="mt-1 text-xs leading-relaxed text-foreground/70">
                                            {q.why}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-primary">
                                            <Lightbulb className="h-2.5 w-2.5" />
                                            How to answer
                                          </p>
                                          <p className="mt-1 text-xs leading-relaxed text-foreground/70">
                                            {q.suggestedApproach}
                                          </p>
                                        </div>
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </li>
                            );
                          })}
                        </ol>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
