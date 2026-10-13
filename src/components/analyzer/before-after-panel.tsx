"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  GitCompareArrows,
  Loader2,
  ArrowRight,
  Copy,
  Check,
  Wand2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { readCache, rewriteKey } from "@/lib/local-cache";

interface Rewrite {
  id: string;
  original: string;
  suggested: string;
  category: string;
}

interface BeforeAfterData {
  original: string;
  after: string;
  rewrites: Rewrite[];
  appliedCount: number;
  totalRewrites: number;
}

interface BeforeAfterPanelProps {
  reportId: string;
  resumeText?: string;
}

export function BeforeAfterPanel({ reportId, resumeText }: BeforeAfterPanelProps) {
  const [data, setData] = useState<BeforeAfterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState<"split" | "after">("split");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/${reportId}/before-after`, { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.rewrites?.length) {
        setData(json);
        return;
      }
      // Stateless fallback: apply locally cached rewrites to the resume text.
      const cached = readCache<Rewrite[]>(rewriteKey(reportId));
      if (resumeText && cached && cached.length > 0) {
        const post = await fetch(`/api/reports/${reportId}/before-after`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ originalText: resumeText, rewrites: cached }),
        });
        const stateless = await post.json();
        if (post.ok) setData(stateless);
      }
    } catch {
      /* silent — empty state renders */
    } finally {
      setLoading(false);
    }
  }, [reportId, resumeText]);

  useEffect(() => {
    load();
  }, [load]);

  const copyAfter = useCallback(async () => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.after);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
      toast.success("After version copied");
    } catch {
      toast.error("Copy failed");
    }
  }, [data]);

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-md border border-dashed border-border/70 bg-muted/20 py-16">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data || data.rewrites.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border/70 bg-muted/20 px-6 py-16 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-card">
          <GitCompareArrows className="h-4 w-4 text-primary" />
        </span>
        <p className="mt-4 font-serif text-base italic text-foreground/80">
          No rewrites to apply yet
        </p>
        <p className="mt-1 max-w-[320px] text-xs text-muted-foreground">
          Generate rewrite suggestions on the Rewrites tab first. Then come back here to preview your résumé with all rewrites applied, side by side with the original.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Step 09 — Before / After
          </p>
          <h3 className="mt-1.5 font-serif text-lg italic text-foreground">
            Your résumé, rewritten
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex items-center gap-0.5 rounded-md border border-border/60 bg-muted/20 p-0.5">
            <button
              onClick={() => setView("split")}
              className={`rounded px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                view === "split" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              Split
            </button>
            <button
              onClick={() => setView("after")}
              className={`rounded px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                view === "after" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              After only
            </button>
          </div>
          <Button
            onClick={copyAfter}
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 font-mono text-[11px] uppercase tracking-wide"
          >
            {copied ? <Check className="h-3 w-3 text-primary" /> : <Copy className="h-3 w-3" />}
            Copy after
          </Button>
        </div>
      </div>

      {/* Summary bar */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-md border border-primary/25 bg-primary/5 px-4 py-2.5 text-xs">
        <span className="flex items-center gap-1.5">
          <Wand2 className="h-3 w-3 text-primary" />
          <span className="font-mono uppercase tracking-wider text-muted-foreground">
            Applied
          </span>
          <span className="font-mono tabular-nums text-primary">
            {data.appliedCount}
          </span>
          <span className="font-mono text-muted-foreground">/ {data.totalRewrites}</span>
        </span>
        {data.appliedCount < data.totalRewrites && (
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <AlertCircle className="h-3 w-3" />
            {data.totalRewrites - data.appliedCount} couldn&apos;t be auto-matched (line edited or removed)
          </span>
        )}
      </div>

      {/* Diff view */}
      <AnimatePresence mode="wait">
        {view === "split" ? (
          <motion.div
            key="split"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border/60 bg-border/60 md:grid-cols-[1fr_auto_1fr]"
          >
            <div className="bg-card">
              <div className="flex items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-2.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  Before
                </span>
                <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                  {data.original.split(/\s+/).filter(Boolean).length} words
                </span>
              </div>
              <pre className="max-h-[520px] overflow-y-auto scroll-thin whitespace-pre-wrap break-words px-4 py-4 font-mono text-[12px] leading-relaxed text-foreground/55">
                {data.original}
              </pre>
            </div>
            <div className="hidden items-center justify-center bg-card px-2 md:flex">
              <ArrowRight className="h-5 w-5 text-primary" />
            </div>
            <div className="bg-primary/[0.03]">
              <div className="flex items-center justify-between border-b border-border/60 bg-primary/5 px-4 py-2.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
                  After
                </span>
                <span className="font-mono text-[10px] tabular-nums text-primary">
                  {data.after.split(/\s+/).filter(Boolean).length} words
                </span>
              </div>
              <pre className="max-h-[520px] overflow-y-auto scroll-thin whitespace-pre-wrap break-words px-4 py-4 font-mono text-[12px] leading-relaxed text-foreground">
                {data.after}
              </pre>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="after"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden rounded-lg border border-border/60 bg-primary/[0.03]"
          >
            <div className="flex items-center justify-between border-b border-border/60 bg-primary/5 px-4 py-2.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
                Rewritten résumé
              </span>
              <span className="font-mono text-[10px] tabular-nums text-primary">
                {data.after.split(/\s+/).filter(Boolean).length} words
              </span>
            </div>
            <pre className="max-h-[600px] overflow-y-auto scroll-thin whitespace-pre-wrap break-words px-5 py-5 font-mono text-[13px] leading-relaxed text-foreground">
              {data.after}
            </pre>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
