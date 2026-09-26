"use client";

import Link from "next/link";
import { ScanText } from "lucide-react";
import { ModeToggle } from "./mode-toggle";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-border/70 bg-card">
            <ScanText className="h-3.5 w-3.5 text-primary" />
          </span>
          <span className="flex items-baseline gap-1.5">
            <span className="font-serif text-lg italic tracking-tight text-foreground">
              Ledger
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground sm:inline">
              Resume Intelligence
            </span>
          </span>
        </Link>

        <nav className="flex items-center gap-1">
          <a
            href="#analyzer"
            className="hidden rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground sm:inline-block"
          >
            Analyze
          </a>
          <a
            href="#how"
            className="hidden rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground sm:inline-block"
          >
            How it works
          </a>
          <a
            href="#history"
            className="hidden rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground sm:inline-block"
          >
            History
          </a>
          <div className="ml-1">
            <ModeToggle />
          </div>
        </nav>
      </div>
    </header>
  );
}
