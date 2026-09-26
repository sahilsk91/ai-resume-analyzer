"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bookmark,
  Plus,
  Trash2,
  Loader2,
  Check,
  FileText,
  Building2,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";

interface SavedJD {
  id: string;
  title: string;
  company: string | null;
  content: string;
  sourceRole: string | null;
  createdAt: string;
}

interface JobDescriptionLibraryProps {
  // Called when user picks a saved JD to apply to the analyzer's JD textarea
  onApply: (content: string) => void;
  // Current JD text — used to offer a "save current" shortcut
  currentContent?: string;
}

export function JobDescriptionLibrary({
  onApply,
  currentContent,
}: JobDescriptionLibraryProps) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<SavedJD[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCompany, setNewCompany] = useState("");
  const [newContent, setNewContent] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/job-descriptions", { cache: "no-store" });
      const data = await res.json();
      if (data.jobDescriptions) setItems(data.jobDescriptions);
    } catch {
      /* silent */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      load();
      if (currentContent && currentContent.trim().length > 30 && !newContent) {
        setNewContent(currentContent);
      }
    }
  }, [open, load, currentContent, newContent]);

  const save = useCallback(async () => {
    if (!newTitle.trim() || newContent.trim().length < 30) {
      toast.error("Title and at least 30 chars of content required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/job-descriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          company: newCompany.trim() || null,
          content: newContent.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setItems((prev) => [data, ...prev]);
      setNewTitle("");
      setNewCompany("");
      setNewContent("");
      toast.success("Saved to library");
    } catch (err) {
      toast.error("Could not save", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  }, [newTitle, newCompany, newContent]);

  const remove = useCallback(async (id: string) => {
    const prev = items;
    setItems((l) => l.filter((x) => x.id !== id));
    try {
      await fetch(`/api/job-descriptions/${id}`, { method: "DELETE" });
      toast.success("Deleted");
    } catch {
      setItems(prev);
      toast.error("Delete failed");
    }
  }, [items]);

  const apply = useCallback(
    (jd: SavedJD) => {
      onApply(jd.content);
      setActiveId(jd.id);
      setOpen(false);
      toast.success("Job description applied", {
        description: jd.title,
      });
    },
    [onApply]
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 rounded-md font-mono text-[11px] uppercase tracking-wide"
        >
          <Bookmark className="h-3 w-3" />
          Library
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl gap-0 p-0 sm:rounded-lg">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="flex items-center gap-2 font-serif text-lg italic text-foreground">
            <Bookmark className="h-4 w-4 text-primary" />
            Saved job descriptions
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Pin role descriptions once, reuse them across analyses to keep keyword calibration consistent.
          </DialogDescription>
        </DialogHeader>

        <div className="grid max-h-[70vh] grid-cols-1 md:grid-cols-2">
          {/* Left: list */}
          <div className="border-b border-border/60 md:border-b-0 md:border-r">
            <div className="flex items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-2.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Library · {items.length}
              </span>
            </div>
            <ScrollArea className="max-h-[55vh] scroll-thin">
              {loading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                  <Bookmark className="h-5 w-5 text-muted-foreground/50" />
                  <p className="mt-3 font-serif text-sm italic text-foreground/70">
                    Nothing saved yet
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Save your first role description on the right.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border/60">
                  <AnimatePresence initial={false}>
                    {items.map((jd) => {
                      const active = activeId === jd.id;
                      return (
                        <motion.li
                          key={jd.id}
                          layout
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0, height: 0 }}
                          className="group relative"
                        >
                          <button
                            onClick={() => apply(jd)}
                            className="flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-accent/30"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <FileText className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
                                <span className="truncate text-sm font-medium text-foreground">
                                  {jd.title}
                                </span>
                              </div>
                              {active && (
                                <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                              )}
                            </div>
                            {jd.company && (
                              <span className="flex items-center gap-1 pl-4 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                <Building2 className="h-2.5 w-2.5" />
                                {jd.company}
                              </span>
                            )}
                            <p className="line-clamp-2 pl-4 text-xs leading-relaxed text-muted-foreground">
                              {jd.content}
                            </p>
                            <span className="flex items-center gap-1 pl-4 font-mono text-[9px] uppercase tracking-wider text-muted-foreground/70">
                              <Calendar className="h-2.5 w-2.5" />
                              {new Date(jd.createdAt).toLocaleDateString(undefined, {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </span>
                          </button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              remove(jd.id);
                            }}
                            className="absolute right-1 top-1 h-6 w-6 opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                            aria-label="Delete"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              )}
            </ScrollArea>
          </div>

          {/* Right: save form */}
          <div className="flex flex-col">
            <div className="border-b border-border/60 bg-muted/20 px-4 py-2.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Save new
              </span>
            </div>
            <div className="flex-1 space-y-3 p-4">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Title *
                </label>
                <Input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Senior Frontend Engineer"
                  className="h-8 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Company
                </label>
                <Input
                  value={newCompany}
                  onChange={(e) => setNewCompany(e.target.value)}
                  placeholder="optional"
                  className="h-8 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Description *
                </label>
                <Textarea
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Paste the full job description…"
                  className="min-h-[140px] resize-y text-xs leading-relaxed"
                />
                <p className="mt-1 text-right font-mono text-[10px] tabular-nums text-muted-foreground">
                  {newContent.trim().split(/\s+/).filter(Boolean).length} words
                </p>
              </div>
              <Button
                onClick={save}
                disabled={saving || !newTitle.trim() || newContent.trim().length < 30}
                className="h-9 w-full gap-1.5 font-mono text-[11px] uppercase tracking-wide"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                {saving ? "Saving…" : "Save to library"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
