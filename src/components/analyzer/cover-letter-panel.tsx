"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  PenLine,
  Loader2,
  Copy,
  Check,
  Trash2,
  FileText,
  RefreshCw,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { readCache, writeCache, coverKey } from "@/lib/local-cache";

type Tone = "professional" | "enthusiastic" | "concise" | "formal";

interface Letter {
  id: string;
  tone: string;
  content: string;
  wordCount: number;
  createdAt: string;
}

interface CoverLetterPanelProps {
  reportId: string;
  resumeText?: string;
  jobDescription?: string;
}

const TONE_LABELS: Record<Tone, string> = {
  professional: "Professional",
  enthusiastic: "Enthusiastic",
  concise: "Concise",
  formal: "Formal",
};

export function CoverLetterPanel({ reportId, resumeText, jobDescription }: CoverLetterPanelProps) {
  const [letters, setLetters] = useState<Letter[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [tone, setTone] = useState<Tone>("professional");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const key = coverKey(reportId);
    const applyCached = () => {
      const cached = readCache<Letter[]>(key);
      if (cached && cached.length > 0) {
        setLetters(cached);
        setExpandedId(cached[0].id);
      }
    };
    try {
      const res = await fetch(`/api/reports/${reportId}/cover-letter`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.coverLetters) {
        setLetters(data.coverLetters);
        if (data.coverLetters[0]) setExpandedId(data.coverLetters[0].id);
        writeCache(key, data.coverLetters);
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
      const res = await fetch(`/api/reports/${reportId}/cover-letter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tone, resumeText, jobDescription }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed.");
      setLetters((prev) => {
        const next = [data, ...prev];
        writeCache(coverKey(reportId), next);
        return next;
      });
      setExpandedId(data.id);
      toast.success("Cover letter drafted", { description: `${TONE_LABELS[tone]} · ${data.wordCount} words` });
    } catch (err) {
      toast.error("Could not draft cover letter", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [reportId, tone, resumeText, jobDescription]);

  const remove = useCallback(async (id: string) => {
    const prev = letters;
    const next = letters.filter((x) => x.id !== id);
    setLetters(next);
    writeCache(coverKey(reportId), next);
    if (expandedId === id) setExpandedId(null);
    try {
      await fetch(`/api/reports/${reportId}/cover-letter?letterId=${id}`, { method: "DELETE" });
      toast.success("Deleted");
    } catch {
      setLetters(prev);
      writeCache(coverKey(reportId), prev);
      toast.error("Delete failed");
    }
  }, [letters, reportId, expandedId]);

  const copy = useCallback(async (letter: Letter) => {
    try {
      await navigator.clipboard.writeText(letter.content);
      setCopiedId(letter.id);
      setTimeout(() => setCopiedId(null), 1600);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Copy failed");
    }
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Step 04 — Cover letter
          </p>
          <h3 className="mt-1.5 font-serif text-lg italic text-foreground">
            Drafted from your résumé
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Tone
            </span>
            <Select value={tone} onValueChange={(v) => setTone(v as Tone)}>
              <SelectTrigger className="h-8 w-[130px] gap-1.5 rounded-md border-border/60 font-mono text-[11px] uppercase tracking-wide">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(TONE_LABELS) as Tone[]).map((t) => (
                  <SelectItem key={t} value={t} className="font-mono text-xs uppercase tracking-wide">
                    {TONE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
                Drafting…
              </>
            ) : (
              <>
                <PenLine className="h-3.5 w-3.5" />
                Draft
              </>
            )}
          </Button>
        </div>
      </div>

      {loadingList ? (
        <div className="flex items-center justify-center rounded-md border border-dashed border-border/70 bg-muted/20 py-12">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </div>
      ) : letters.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border/70 bg-muted/20 px-6 py-14 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-card">
            <PenLine className="h-4 w-4 text-primary" />
          </span>
          <p className="mt-4 font-serif text-base italic text-foreground/80">
            No cover letters yet
          </p>
          <p className="mt-1 max-w-[280px] text-xs text-muted-foreground">
            Pick a tone and draft a cover letter. Each draft is saved here so you can iterate or compare tones.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <AnimatePresence initial={false}>
            {letters.map((letter) => {
              const expanded = expandedId === letter.id;
              return (
                <motion.div
                  key={letter.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden rounded-md border border-border/60 bg-card"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setExpandedId(expanded ? null : letter.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setExpandedId(expanded ? null : letter.id);
                      }
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/30"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {TONE_LABELS[letter.tone as Tone] ?? letter.tone}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums text-muted-foreground/70">
                        {letter.wordCount} words
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground/70">
                        {new Date(letter.createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => { e.stopPropagation(); copy(letter); }}
                        className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        aria-label="Copy"
                      >
                        {copiedId === letter.id ? (
                          <Check className="h-3 w-3 text-primary" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); remove(letter.id); }}
                        className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                        aria-label="Delete"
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
                        <div className="px-5 py-5">
                          <p className="whitespace-pre-wrap font-serif text-[13.5px] leading-relaxed text-foreground/90">
                            {letter.content}
                          </p>
                        </div>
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
