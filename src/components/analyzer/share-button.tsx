"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Share2,
  Copy,
  Check,
  Trash2,
  Loader2,
  ExternalLink,
  Eye,
  Link as LinkIcon,
  Clock,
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
import { toast } from "sonner";

interface ShareButtonProps {
  reportId: string;
}

export function ShareButton({ reportId }: ShareButtonProps) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [views, setViews] = useState(0);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [lastViewedAt, setLastViewedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/${reportId}/share`, { cache: "no-store" });
      const data = await res.json();
      if (data.token) {
        setToken(data.token);
        setViews(data.views ?? 0);
        setCreatedAt(data.createdAt);
        setLastViewedAt(data.lastViewedAt);
      } else {
        setToken(null);
      }
    } catch {
      /* silent */
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const create = useCallback(async () => {
    setCreating(true);
    try {
      const res = await fetch(`/api/reports/${reportId}/share`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setToken(data.token);
      setViews(data.views ?? 0);
      setCreatedAt(data.createdAt);
      setLastViewedAt(data.lastViewedAt);
      toast.success("Share link created");
    } catch (err) {
      toast.error("Could not create share link", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setCreating(false);
    }
  }, [reportId]);

  const revoke = useCallback(async () => {
    try {
      await fetch(`/api/reports/${reportId}/share`, { method: "DELETE" });
      setToken(null);
      setViews(0);
      setCreatedAt(null);
      setLastViewedAt(null);
      toast.success("Share link revoked");
    } catch {
      toast.error("Revoke failed");
    }
  }, [reportId]);

  const copy = useCallback(async () => {
    if (!token) return;
    const url = `${window.location.origin}/?share=${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
      toast.success("Link copied");
    } catch {
      toast.error("Copy failed");
    }
  }, [token]);

  const shareUrl = token ? `${typeof window !== "undefined" ? window.location.origin : ""}/?share=${token}` : "";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 rounded-md font-mono text-[11px] uppercase tracking-wide"
        >
          <Share2 className="h-3 w-3" />
          Share
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md gap-0 p-0 sm:rounded-lg">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="flex items-center gap-2 font-serif text-lg italic text-foreground">
            <LinkIcon className="h-4 w-4 text-primary" />
            Share this report
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Generate a public, read-only link to this analysis. Anyone with the link can view (but not edit) the report.
          </DialogDescription>
        </DialogHeader>

        <div className="p-5">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          ) : token ? (
            <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
              {/* Link box */}
              <div className="flex items-center gap-2 rounded-md border border-border/60 bg-muted/20 p-2">
                <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-foreground">
                  {shareUrl}
                </code>
                <Button
                  onClick={copy}
                  size="sm"
                  variant="ghost"
                  className="h-7 shrink-0 gap-1 px-2"
                  aria-label="Copy link"
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-primary" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </Button>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-2">
                <Stat icon={Eye} label="Views" value={String(views)} />
                <Stat
                  icon={Clock}
                  label="Created"
                  value={
                    createdAt
                      ? new Date(createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })
                      : "—"
                  }
                />
                <Stat
                  icon={Clock}
                  label="Last view"
                  value={
                    lastViewedAt
                      ? new Date(lastViewedAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })
                      : "—"
                  }
                />
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border border-border/60 px-3 font-mono text-[11px] uppercase tracking-wide text-foreground transition-colors hover:bg-muted/30"
                >
                  <ExternalLink className="h-3 w-3" />
                  Open
                </a>
                <Button
                  onClick={revoke}
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 font-mono text-[11px] uppercase tracking-wide text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3" />
                  Revoke
                </Button>
              </div>
            </motion.div>
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-card">
                <Share2 className="h-4 w-4 text-primary" />
              </span>
              <p className="mt-4 font-serif text-sm italic text-foreground/80">
                No share link yet
              </p>
              <p className="mt-1 max-w-[280px] text-xs text-muted-foreground">
                Create a public link to share this report with a mentor, coach, or hiring manager.
              </p>
              <Button
                onClick={create}
                disabled={creating}
                className="mt-5 h-9 gap-1.5 rounded-md font-mono text-[11px] uppercase tracking-wide"
              >
                {creating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LinkIcon className="h-3.5 w-3.5" />
                )}
                {creating ? "Creating…" : "Create link"}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-md border border-border/60 bg-muted/20 px-2.5 py-2">
      <div className="flex items-center gap-1">
        <Icon className="h-2.5 w-2.5 text-muted-foreground" />
        <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
      </div>
      <p className="mt-0.5 font-mono text-sm tabular-nums text-foreground">{value}</p>
    </div>
  );
}
