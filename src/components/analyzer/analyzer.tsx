"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { UploadCard } from "./upload-card";
import { ReportView } from "./report-view";
import { HistoryList, type HistoryItem } from "./history-list";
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

  // Load history on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/reports", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled && data.reports) {
          setHistory(data.reports);
        }
      } catch {
        // silent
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
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Analysis failed.");
        }

        const report: ActiveReport = {
          id: data.id,
          createdAt: data.createdAt,
          analysis: data.analysis,
          resume: { text: params.resumeText || undefined },
        };
        setActive(report);
        setHistory((h) => [
          {
            id: report.id,
            fileName: report.analysis.fileName,
            atsScore: report.analysis.atsScore,
            overallScore: report.analysis.overallScore,
            summary: report.analysis.summary,
            createdAt: report.createdAt,
          },
          ...h.filter((x) => x.id !== report.id),
        ]);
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
    setHistory((h) => h.filter((x) => x.id !== id));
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

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-8">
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
