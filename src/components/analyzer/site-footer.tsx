export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto border-t border-border/60 bg-background">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 py-6 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-baseline gap-2">
          <span className="font-serif text-base italic text-foreground">Ledger</span>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Resume Intelligence
          </span>
        </div>
        <p className="font-mono text-[11px] text-muted-foreground">
          © {year} · Built for honest, editorial resume review.
        </p>
      </div>
    </footer>
  );
}
