"use client";

import { useCallback, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  UploadCloud,
  FileText,
  X,
  Loader2,
  Layers,
  CheckCircle2,
  XCircle,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AnalysisResult } from "@/lib/types";
import type { HistoryItem } from "./history-list";
import { toast } from "sonner";

interface BatchUploadCardProps {
  onComplete: (newItems: HistoryItem[], firstActiveId?: string) => void;
  onClose: () => void;
}

interface BatchFileState {
  file: File;
  status: "pending" | "analyzing" | "done" | "error";
  analysis?: AnalysisResult;
  reportId?: string;
  createdAt?: string;
  error?: string;
}

const STEPS = ["Uploading", "Reading résumés", "Scoring ATS", "Auditing skills", "Drafting notes"];

export function BatchUploadCard({ onComplete, onClose }: BatchUploadCardProps) {
  const [files, setFiles] = useState<BatchFileState[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback((list: FileList | null) => {
    if (!list) return;
    const next: BatchFileState[] = [];
    for (const f of Array.from(list)) {
      const ok =
        f.type.includes("pdf") ||
        f.name.toLowerCase().endsWith(".pdf") ||
        f.name.toLowerCase().endsWith(".txt") ||
        f.type.startsWith("text/");
      if (!ok) continue;
      next.push({ file: f, status: "pending" });
    }
    setFiles((prev) => [...prev, ...next].slice(0, 5));
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const canRun = files.length >= 2 && files.length <= 5 && !running;

  const run = async () => {
    if (!canRun) return;
    setRunning(true);
    setStep(0);
    // Mark all as analyzing
    setFiles((prev) => prev.map((f) => ({ ...f, status: "analyzing" as const })));

    const stepTimer = setInterval(() => {
      setStep((s) => (s < STEPS.length - 1 ? s + 1 : s));
    }, 2500);

    try {
      const fd = new FormData();
      files.forEach((f) => fd.append("files", f.file));
      const res = await fetch("/api/analyze-batch", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Batch failed");

      // Map results back to files (match by fileName)
      const newHistory: HistoryItem[] = [];
      setFiles((prev) =>
        prev.map((f) => {
          const result = data.results.find(
            (r: { fileName: string }) => r.fileName === f.file.name
          );
          if (!result) {
            return { ...f, status: "error" as const, error: "No result returned." };
          }
          if (!result.ok) {
            return { ...f, status: "error" as const, error: result.error };
          }
          newHistory.push({
            id: result.reportId,
            fileName: result.analysis.fileName,
            atsScore: result.analysis.atsScore,
            overallScore: result.analysis.overallScore,
            summary: result.analysis.summary,
            createdAt: result.createdAt,
          });
          return {
            ...f,
            status: "done" as const,
            analysis: result.analysis,
            reportId: result.reportId,
            createdAt: result.createdAt,
          };
        })
      );

      const okCount = newHistory.length;
      const errCount = files.length - okCount;
      toast.success("Batch complete", {
        description: `${okCount} analyzed${errCount ? ` · ${errCount} failed` : ""}`,
      });

      // Give a moment to see results before closing
      setTimeout(() => {
        onComplete(newHistory, newHistory[0]?.id);
      }, 1500);
    } catch (err) {
      toast.error("Batch analysis failed", {
        description: err instanceof Error ? err.message : undefined,
      });
      setFiles((prev) =>
        prev.map((f) => ({ ...f, status: "error" as const, error: "Batch failed." }))
      );
    } finally {
      clearInterval(stepTimer);
      setRunning(false);
    }
  };

  const doneCount = files.filter((f) => f.status === "done").length;
  const errCount = files.filter((f) => f.status === "error").length;

  return (
    <div className="rounded-lg border border-border/60 bg-card">
      <div className="flex items-center justify-between border-b border-border/60 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Layers className="h-3.5 w-3.5 text-primary" />
          <h2 className="font-serif text-base italic text-foreground">Batch analysis</h2>
        </div>
        <button
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Close batch mode"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="p-5">
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />

        {files.length === 0 ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={cn(
              "group flex w-full flex-col items-center justify-center gap-3 rounded-md border border-dashed px-6 py-12 text-center transition-all",
              dragOver
                ? "border-primary bg-primary/5"
                : "border-border/70 bg-muted/20 hover:border-border hover:bg-muted/40"
            )}
          >
            <span
              className={cn(
                "flex h-12 w-12 items-center justify-center rounded-full border transition-colors",
                dragOver ? "border-primary bg-primary/10" : "border-border/70 bg-card"
              )}
            >
              <UploadCloud className={cn("h-5 w-5", dragOver ? "text-primary" : "text-muted-foreground")} />
            </span>
            <div>
              <p className="text-sm font-medium text-foreground">
                Drop 2–5 résumés here, or{" "}
                <span className="text-primary underline-offset-2 group-hover:underline">
                  browse
                </span>
              </p>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Compare candidates · rank by ATS score
              </p>
            </div>
          </button>
        ) : (
          <div className="space-y-2">
            <AnimatePresence initial={false}>
              {files.map((f, i) => (
                <motion.div
                  key={`${f.file.name}-${i}`}
                  layout
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className={cn(
                    "flex items-center gap-3 rounded-md border p-3 transition-colors",
                    f.status === "done" && "border-primary/30 bg-primary/5",
                    f.status === "error" && "border-destructive/30 bg-destructive/5",
                    (f.status === "pending" || f.status === "analyzing") && "border-border/70 bg-muted/20"
                  )}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border/70 bg-card">
                    {f.status === "done" ? (
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                    ) : f.status === "error" ? (
                      <XCircle className="h-4 w-4 text-destructive" />
                    ) : f.status === "analyzing" ? (
                      <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    ) : (
                      <FileText className="h-4 w-4 text-muted-foreground" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-foreground">
                        {f.file.name}
                      </p>
                      {f.analysis && (
                        <span className="shrink-0 font-mono text-sm font-medium tabular-nums text-primary">
                          {f.analysis.atsScore}
                        </span>
                      )}
                    </div>
                    {f.error && (
                      <p className="mt-0.5 truncate text-xs text-destructive">
                        {f.error}
                      </p>
                    )}
                    {f.analysis && (
                      <p className="mt-0.5 line-clamp-1 text-xs italic text-foreground/70">
                        {f.analysis.summary}
                      </p>
                    )}
                    {f.status === "pending" && (
                      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        Queued
                      </p>
                    )}
                    {f.status === "analyzing" && (
                      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-primary">
                        Analyzing…
                      </p>
                    )}
                  </div>
                  {!running && (
                    <button
                      onClick={() => removeFile(i)}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      aria-label="Remove"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>

            {files.length < 5 && !running && (
              <button
                onClick={() => inputRef.current?.click()}
                className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-border/70 py-2.5 text-xs text-muted-foreground transition-colors hover:border-border hover:text-foreground"
              >
                <UploadCloud className="h-3 w-3" />
                Add another file ({files.length}/5)
              </button>
            )}
          </div>
        )}

        {/* Progress bar while running */}
        {running && (
          <div className="mt-4 rounded-md border border-border/60 bg-muted/20 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {STEPS[step]}
              </span>
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                {doneCount + errCount}/{files.length}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {STEPS.map((_, i) => (
                <span
                  key={i}
                  className={cn(
                    "h-1 flex-1 rounded-full transition-colors",
                    i <= step ? "bg-primary" : "bg-muted"
                  )}
                />
              ))}
            </div>
          </div>
        )}

        {files.length > 0 && (
          <div className="mt-4 flex items-center gap-2">
            <Button
              onClick={run}
              disabled={!canRun}
              className="h-10 flex-1 gap-2 rounded-md font-mono text-xs uppercase tracking-[0.15em]"
            >
              {running ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Analyzing {files.length}…
                </>
              ) : (
                <>
                  <Layers className="h-3.5 w-3.5" />
                  Analyze {files.length} {files.length === 1 ? "résumé" : "résumés"}
                </>
              )}
            </Button>
            {!running && doneCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="h-10 gap-1.5 font-mono text-[11px] uppercase tracking-wide"
              >
                Done
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
