"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { UploadCard } from "./upload-card";
import { ReportView } from "./report-view";
import { HistoryList, type HistoryItem } from "./history-list";
import { BatchUploadCard } from "./batch-upload-card";
import { ComparisonPanel } from "./comparison-panel";
import { readCache, writeCache, historyKey } from "@/lib/local-cache";
import type { AnalysisResult } from "@/lib/types";

interface ActiveReport {
  id: string;
  createdAt: string;
  analysis: AnalysisResult;
  resume?: {
    text?: string;
  };
}

const LOADING_STEPS = [
  "Reading the résumé",
  "Cross-referencing ATS patterns",
  "Auditing keywords",
  "Scoring impact & structure",
  "Drafting editorial notes",
];

export function Analyzer() {
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<ActiveReport | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [loadingReportId, setLoadingReportId] = useState<string | null>(null);
  const [mode, setMode] = useState<"single" | "batch" | "compare">("single");

  // Load history on mount (server first, local mirror as fallback/merge)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/reports", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled) {
          const server: HistoryItem[] = data.reports ?? [];
          const cached = readCache<HistoryItem[]>(historyKey()) ?? [];
          const merged = [...server];
          for (const c of cached) {
            if (!merged.some((m) => m.id === c.id)) merged.push(c);
          }
          merged.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
          setHistory(merged);
          if (server.length > 0) writeCache(historyKey(), merged.slice(0, 50));
        }
      } catch {
        if (!cancelled) {
          const cached = readCache<HistoryItem[]>(historyKey()) ?? [];
          setHistory(cached);
        }
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Loading step animation
  useEffect(() => {
    if (!loading) return;
    setLoadingStep(0);
    const id = setInterval(() => {
      setLoadingStep((s) => (s < LOADING_STEPS.length - 1 ? s + 1 : s));
    }, 2200);
    return () => clearInterval(id);
  }, [loading]);

  const handleAnalyze = useCallback(
    async (params: {
      file?: File;
      resumeText?: string;
      jobDescription: string;
      fileName?: string;
    }) => {
      setError(null);
      setLoading(true);
      setActive(null);
      try {
        const fd = new FormData();
        if (params.file) fd.append("file", params.file);
        if (params.resumeText) fd.append("resumeText", params.resumeText);
        fd.append("jobDescription", params.jobDescription || "");
        if (params.fileName) fd.append("fileName", params.fileName);

        const res = await fetch("/api/analyze", { method: "POST", body: fd });
        const text = await res.text();
        let data: {
          id?: string;
          createdAt?: string;
          analysis?: AnalysisResult;
          resume?: { text?: string };
          error?: string;
        } = {};
        try {
          data = text ? (JSON.parse(text) as typeof data) : {};
        } catch {
          throw new Error(
            res.status === 504 || res.status === 408
              ? "The analysis took too long and timed out. Try a shorter resume or try again."
              : "The server returned an unexpected response. Please try again."
          );
        }
        if (!res.ok || !data.analysis) {
          throw new Error(data.error || "Analysis failed.");
        }

        const report: ActiveReport = {
          id: data.id ?? `local-${Date.now()}`,
          createdAt: data.createdAt ?? new Date().toISOString(),
          analysis: data.analysis,
          resume: { text: params.resumeText || data.resume?.text },
        };
        setActive(report);
        if (data.id) {
          setHistory((h) => {
            const next = [
              {
                id: report.id,
                fileName: report.analysis.fileName,
                atsScore: report.analysis.atsScore,
                overallScore: report.analysis.overallScore,
                summary: report.analysis.summary,
                createdAt: report.createdAt,
              },
              ...h.filter((x) => x.id !== report.id),
            ];
            writeCache(historyKey(), next.slice(0, 50));
            return next;
          });
        }
        toast.success("Analysis complete", {
          description: `ATS score: ${report.analysis.atsScore}/100`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Something went wrong.";
        setError(msg);
        toast.error("Analysis failed", { description: msg });
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const handleSelect = useCallback(async (id: string) => {
    if (active?.id === id) return;
    setLoadingReportId(id);
    try {
      const res = await fetch(`/api/reports/${id}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load report.");
      setActive({
        id: data.id,
        createdAt: data.createdAt,
        analysis: data.analysis,
        resume: data.resume ? { text: data.resume.text } : undefined,
      });
    } catch (err) {
      toast.error("Could not load report", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoadingReportId(null);
    }
  }, [active?.id]);

  const handleDelete = useCallback(async (id: string) => {
    const prev = history;
    const next = history.filter((x) => x.id !== id);
    setHistory(next);
    writeCache(historyKey(), next.slice(0, 50));
    if (active?.id === id) setActive(null);
    try {
      const res = await fetch(`/api/reports/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed.");
      toast.success("Report deleted");
    } catch {
      setHistory(prev);
      toast.error("Could not delete report");
    }
  }, [history, active?.id]);

  const handleBatchComplete = useCallback(
    (newItems: HistoryItem[], firstActiveId?: string) => {
      setHistory((h) => [...newItems, ...h.filter((x) => !newItems.some((n) => n.id === x.id))]);
      setMode("single");
      if (firstActiveId) {
        handleSelect(firstActiveId);
      } else {
        document.getElementById("analyzer")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [handleSelect]
  );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-6">
        {/* Mode toggle */}
        <ModeToggle mode={mode} onChange={setMode} historyCount={history.length} />

        <AnimatePresence mode="wait">
          {mode === "batch" ? (
            <motion.div key="batch" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              <BatchUploadCard
                onComplete={handleBatchComplete}
                onClose={() => setMode("single")}
              />
            </motion.div>
          ) : mode === "compare" ? (
            <motion.div key="compare" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              <ComparisonPanel history={history} onClose={() => setMode("single")} />
            </motion.div>
          ) : (
            <motion.div key="single" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="space-y-8">
              <UploadCard onAnalyze={handleAnalyze} loading={loading} error={error} />

              <AnimatePresence mode="wait">
                {loading ? (
                  <LoadingPanel step={loadingStep} key="loading" />
                ) : active ? (
                  <motion.div key={active.id} className="rounded-lg border border-border/60 bg-background p-5 sm:p-7">
                    <ReportView
                      data={active}
                      onClear={() => {
                        setActive(null);
                        document.getElementById("analyzer")?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                    />
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <aside id="history" className="lg:sticky lg:top-20 lg:self-start">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            History
          </h3>
          {historyLoading && (
            <span className="font-mono text-[10px] text-muted-foreground">loading…</span>
          )}
        </div>
        <HistoryList
          items={history}
          activeId={active?.id ?? null}
          loadingId={loadingReportId}
          onSelect={handleSelect}
          onDelete={handleDelete}
        />
      </aside>
    </div>
  );
}

function LoadingPanel({ step }: { step: number }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="rounded-lg border border-border/60 bg-card p-8 sm:p-12"
    >
      <div className="mx-auto flex max-w-md flex-col items-center text-center">
        <div className="relative h-14 w-14">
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
        <p className="mt-6 font-serif text-lg italic text-foreground">
          {LOADING_STEPS[step]}
        </p>
        <div className="mt-4 flex items-center gap-1.5">
          {LOADING_STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-1 w-6 rounded-full transition-colors ${
                i <= step ? "bg-primary" : "bg-muted"
              }`}
            />
          ))}
        </div>
        <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          The editor is reading · step {step + 1} of {LOADING_STEPS.length}
        </p>
      </div>
    </motion.div>
  );
}

function ModeToggle({
  mode,
  onChange,
  historyCount,
}: {
  mode: "single" | "batch" | "compare";
  onChange: (m: "single" | "batch" | "compare") => void;
  historyCount: number;
}) {
  const tabs: {
    id: "single" | "batch" | "compare";
    label: string;
    disabled?: boolean;
    badge?: string;
  }[] = [
    { id: "single", label: "Single" },
    { id: "batch", label: "Batch", badge: "2–5" },
    {
      id: "compare",
      label: "Compare",
      disabled: historyCount < 2,
      badge: historyCount < 2 ? "need 2" : undefined,
    },
  ];

  return (
    <div className="flex items-center gap-1 rounded-lg border border-border/60 bg-muted/20 p-1">
      {tabs.map((t) => {
        const active = mode === t.id;
        return (
          <button
            key={t.id}
            onClick={() => !t.disabled && onChange(t.id)}
            disabled={t.disabled}
            className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
              active
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="font-mono text-[10px] uppercase tracking-wider">
              {t.label}
            </span>
            {t.badge && (
              <span className="font-mono text-[9px] tabular-nums text-muted-foreground">
                {t.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
