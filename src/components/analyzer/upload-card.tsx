"use client";

import { useCallback, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { UploadCloud, FileText, X, Loader2, ScanLine, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { JobDescriptionLibrary } from "./job-description-library";
import { cn } from "@/lib/utils";

interface UploadCardProps {
  onAnalyze: (params: {
    file?: File;
    resumeText?: string;
    jobDescription: string;
    fileName?: string;
  }) => void;
  loading: boolean;
  error: string | null;
}

export function UploadCard({ onAnalyze, loading, error }: UploadCardProps) {
  const [file, setFile] = useState<File | null>(null);
  const [pasteText, setPasteText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [mode, setMode] = useState<"upload" | "paste">("upload");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback((files: FileList | null) => {
    if (!files || files.length === 0) return;
    const f = files[0];
    const ok =
      f.type.includes("pdf") ||
      f.name.toLowerCase().endsWith(".pdf") ||
      f.name.toLowerCase().endsWith(".txt") ||
      f.type.startsWith("text/");
    if (!ok) return;
    setFile(f);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const canSubmit =
    !loading && ((mode === "upload" && !!file) || (mode === "paste" && pasteText.trim().length > 30));

  const submit = () => {
    if (!canSubmit) return;
    onAnalyze({
      file: mode === "upload" ? file ?? undefined : undefined,
      resumeText: mode === "paste" ? pasteText : undefined,
      jobDescription,
      fileName: file?.name,
    });
  };

  return (
    <div className="rounded-lg border border-border/60 bg-card">
      <div className="border-b border-border/60 px-5 py-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ScanLine className="h-3.5 w-3.5 text-primary" />
            <h2 className="font-serif text-base italic text-foreground">
              Submit your résumé
            </h2>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            PDF / TXT
          </span>
        </div>
      </div>

      <div className="p-5">
        <Tabs value={mode} onValueChange={(v) => setMode(v as "upload" | "paste")}>
          <TabsList className="mb-4 grid w-full grid-cols-2">
            <TabsTrigger value="upload" className="gap-1.5 text-xs">
              <UploadCloud className="h-3.5 w-3.5" />
              Upload file
            </TabsTrigger>
            <TabsTrigger value="paste" className="gap-1.5 text-xs">
              <FileText className="h-3.5 w-3.5" />
              Paste text
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="mt-0">
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <AnimatePresence mode="wait">
              {file ? (
                <motion.div
                  key="file"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center justify-between gap-3 rounded-md border border-border/70 bg-muted/30 p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border/70 bg-card">
                      <FileText className="h-4 w-4 text-primary" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {file.name}
                      </p>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {(file.size / 1024).toFixed(1)} KB ·{" "}
                        {file.type || "unknown"}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0"
                    onClick={() => setFile(null)}
                    aria-label="Remove file"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </motion.div>
              ) : (
                <motion.button
                  key="drop"
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={onDrop}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className={cn(
                    "group flex w-full flex-col items-center justify-center gap-3 rounded-md border border-dashed px-6 py-10 text-center transition-all",
                    dragOver
                      ? "border-primary bg-primary/5"
                      : "border-border/70 bg-muted/20 hover:border-border hover:bg-muted/40"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-full border transition-colors",
                      dragOver
                        ? "border-primary bg-primary/10"
                        : "border-border/70 bg-card group-hover:border-border"
                    )}
                  >
                    <UploadCloud
                      className={cn(
                        "h-5 w-5 transition-colors",
                        dragOver ? "text-primary" : "text-muted-foreground"
                      )}
                    />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Drop your résumé here, or{" "}
                      <span className="text-primary underline-offset-2 group-hover:underline">
                        browse
                      </span>
                    </p>
                    <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      PDF or TXT · up to 10 MB
                    </p>
                  </div>
                </motion.button>
              )}
            </AnimatePresence>
          </TabsContent>

          <TabsContent value="paste" className="mt-0">
            <Textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Paste your résumé text here…"
              className="min-h-[180px] resize-y font-mono text-xs leading-relaxed"
            />
            <p className="mt-1.5 text-right font-mono text-[10px] tabular-nums text-muted-foreground">
              {pasteText.trim().split(/\s+/).filter(Boolean).length} words
            </p>
          </TabsContent>
        </Tabs>

        {/* Optional job description */}
        <div className="mt-5 border-t border-border/60 pt-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground">
              <Briefcase className="h-3.5 w-3.5 text-muted-foreground" />
              Target job description
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                optional
              </span>
            </label>
            <JobDescriptionLibrary
              currentContent={jobDescription}
              onApply={(content) => setJobDescription(content)}
            />
          </div>
          <Textarea
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste a job description to calibrate keyword and skills analysis against a specific role…"
            className="min-h-[90px] resize-y text-xs leading-relaxed"
          />
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
          >
            {error}
          </motion.div>
        )}

        <Button
          onClick={submit}
          disabled={!canSubmit}
          className="mt-4 h-10 w-full gap-2 rounded-md font-mono text-xs uppercase tracking-[0.15em]"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Analyzing…
            </>
          ) : (
            <>
              <ScanLine className="h-3.5 w-3.5" />
              Run analysis
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
