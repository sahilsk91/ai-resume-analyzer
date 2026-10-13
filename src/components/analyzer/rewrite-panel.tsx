"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Wand2,
  Loader2,
  ArrowRight,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  Lightbulb,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { readCache, writeCache, dropCache, rewriteKey } from "@/lib/local-cache";

type Category = "impact" | "clarity" | "keyword" | "quantification" | "verb";

interface Rewrite {
  id: string;
  original: string;
  suggested: string;
  rationale: string;
  category: Category;
}

interface RewritePanelProps {
  reportId: string;
  resumeText?: string;
  jobDescription?: string;
}

const CATEGORY_CONFIG: Record<Category, { label: string; tone: string; dot: string }> = {
  impact: { label: "Impact", tone: "text-primary", dot: "bg-primary" },
  clarity: { label: "Clarity", tone: "text-[oklch(0.5_0.1_230)]", dot: "bg-[oklch(0.5_0.1_230)]" },
  keyword: { label: "Keyword", tone: "text-[oklch(0.5_0.14_300)]", dot: "bg-[oklch(0.5_0.14_300)]" },
  quantification: { label: "Quantification", tone: "text-[oklch(0.55_0.13_60)]", dot: "bg-[oklch(0.62_0.13_60)]" },
  verb: { label: "Verb", tone: "text-[oklch(0.55_0.16_30)]", dot: "bg-[oklch(0.65_0.16_30)]" },
};

export function RewritePanel({ reportId, resumeText, jobDescription }: RewritePanelProps) {
  const [rewrites, setRewrites] = useState<Rewrite[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const key = rewriteKey(reportId);
    try {
      const res = await fetch(`/api/reports/${reportId}/rewrites`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.rewrites) {
        setRewrites(data.rewrites);
        writeCache(key, data.rewrites);
      } else {
        const cached = readCache<Rewrite[]>(key);
        if (cached) setRewrites(cached);
      }
    } catch {
      const cached = readCache<Rewrite[]>(rewriteKey(reportId));
      if (cached) setRewrites(cached);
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
      const res = await fetch(`/api/reports/${reportId}/rewrites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, jobDescription }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed.");
      setRewrites(data.rewrites);
      writeCache(rewriteKey(reportId), data.rewrites);
      toast.success("Rewrites generated", {
        description: `${data.rewrites.length} suggestions`,
      });
    } catch (err) {
      toast.error("Could not generate rewrites", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [reportId, resumeText, jobDescription]);

  const clear = useCallback(async () => {
    const prev = rewrites;
    setRewrites([]);
    dropCache(rewriteKey(reportId));
    try {
      await fetch(`/api/reports/${reportId}/rewrites`, { method: "DELETE" });
      toast.success("Cleared");
    } catch {
      setRewrites(prev);
      writeCache(rewriteKey(reportId), prev);
      toast.error("Clear failed");
    }
  }, [rewrites, reportId]);

  const copy = useCallback(async (r: Rewrite) => {
    try {
      await navigator.clipboard.writeText(r.suggested);
      setCopiedId(r.id);
      setTimeout(() => setCopiedId(null), 1600);
      toast.success("Copied rewrite");
    } catch {
      toast.error("Copy failed");
    }
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Step 06 — Rewrites
          </p>
          <h3 className="mt-1.5 font-serif text-lg italic text-foreground">
            Sharpen the weak lines
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {rewrites.length > 0 && (
            <Button
              onClick={clear}
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 font-mono text-[11px] uppercase tracking-wide text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </Button>
          )}
          <Button
            onClick={generate}
            disabled={loading}
            size="sm"
            className="h-8 gap-1.5 rounded-md font-mono text-[11px] uppercase tracking-wide"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Editing…
              </>
            ) : rewrites.length > 0 ? (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate
              </>
            ) : (
              <>
                <Wand2 className="h-3.5 w-3.5" />
                Generate
              </>
            )}
          </Button>
        </div>
      </div>

      {loadingList ? (
        <div className="flex items-center justify-center rounded-md border border-dashed border-border/70 bg-muted/20 py-12">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </div>
      ) : rewrites.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border/70 bg-muted/20 px-6 py-14 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-card">
            <Wand2 className="h-4 w-4 text-primary" />
          </span>
          <p className="mt-4 font-serif text-base italic text-foreground/80">
            No rewrites yet
          </p>
          <p className="mt-1 max-w-[300px] text-xs text-muted-foreground">
            The model finds the weakest lines in your résumé — vague verbs, unquantified claims, missing role keywords — and rewrites them stronger. Numbers not in your résumé are flagged as <span className="font-mono">[X%]</span> placeholders.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <AnimatePresence initial={false}>
            {rewrites.map((r, i) => {
              const cfg = CATEGORY_CONFIG[r.category] ?? CATEGORY_CONFIG.impact;
              return (
                <motion.div
                  key={r.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ delay: 0.04 * i }}
                  className="overflow-hidden rounded-md border border-border/60 bg-card"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                      <span className={`font-mono text-[10px] uppercase tracking-wider ${cfg.tone}`}>
                        {cfg.label}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums text-muted-foreground/70">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <button
                      onClick={() => copy(r)}
                      className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      aria-label="Copy rewrite"
                    >
                      {copiedId === r.id ? (
                        <Check className="h-3 w-3 text-primary" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-px bg-border/60 sm:grid-cols-[1fr_auto_1fr]">
                    <div className="bg-card px-4 py-3">
                      <p className="mb-1.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                        Original
                      </p>
                      <p className="text-sm leading-relaxed text-foreground/60 line-through decoration-destructive/40">
                        {r.original}
                      </p>
                    </div>
                    <div className="hidden items-center justify-center bg-card px-2 sm:flex">
                      <ArrowRight className="h-4 w-4 text-primary" />
                    </div>
                    <div className="bg-primary/[0.03] px-4 py-3">
                      <p className="mb-1.5 font-mono text-[9px] uppercase tracking-wider text-primary">
                        Suggested
                      </p>
                      <p className="text-sm leading-relaxed text-foreground">
                        {r.suggested}
                      </p>
                    </div>
                  </div>
                  <div className="border-t border-border/60 bg-muted/20 px-4 py-2.5">
                    <p className="flex items-start gap-1.5 text-xs italic leading-relaxed text-muted-foreground">
                      <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-primary/70" />
                      {r.rationale}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
