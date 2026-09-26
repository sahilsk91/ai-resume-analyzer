import {
  ArrowDown,
  FileSearch,
  Gauge,
  Sparkles,
  PenLine,
  MessageCircleQuestion,
  FileDown,
  TrendingUp,
  Wand2,
  Type,
  Bookmark,
  Layers,
  GitCompare,
  Share2,
  GitCompareArrows,
  Target,
  BarChart3,
} from "lucide-react";
import { Suspense } from "react";
import { SiteHeader } from "@/components/analyzer/site-header";
import { SiteFooter } from "@/components/analyzer/site-footer";
import { Analyzer } from "@/components/analyzer/analyzer";
import { AppShell } from "@/components/analyzer/app-shell";

export default function Home() {
  return (
    <Suspense fallback={null}>
      <AppShell>
        <div className="flex min-h-screen flex-col bg-grain">
          <SiteHeader />
          <main className="flex-1">
            <Hero />
            <HowItWorks />
            <Capabilities />
        <section id="analyzer" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="mb-8 flex items-end justify-between border-b border-border/60 pb-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                03 — Analyzer
              </p>
              <h2 className="mt-1 font-serif text-2xl italic text-foreground sm:text-3xl">
                The workbench
              </h2>
            </div>
            <p className="hidden max-w-xs text-right text-xs text-muted-foreground sm:block">
              Upload a résumé, optionally pin a job description, and receive an
              editorial-grade report in seconds.
            </p>
          </div>
          <Analyzer />
        </section>
      </main>
      <SiteFooter />
        </div>
      </AppShell>
    </Suspense>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border/60">
      <div className="mx-auto max-w-6xl px-4 pb-14 pt-16 sm:px-6 sm:pb-20 sm:pt-24">
        <div className="flex items-center gap-3">
          <span className="h-px w-8 bg-border" />
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            01 — Resume Intelligence
          </span>
        </div>

        <h1 className="mt-6 max-w-4xl font-serif text-[2.6rem] leading-[1.04] tracking-tight text-foreground text-balance sm:text-6xl lg:text-7xl">
          Read your résumé
          <br />
          <span className="italic text-primary">the way a recruiter will.</span>
        </h1>

        <p className="mt-6 max-w-xl text-base leading-relaxed text-foreground/70 text-pretty sm:text-lg">
          Upload a résumé and receive an honest, editorial-grade analysis in
          seconds — ATS compatibility score, missing skills, formatting
          checks, and personalized suggestions that actually move the needle.
        </p>

        <div className="mt-9 flex flex-wrap items-center gap-4">
          <a
            href="#analyzer"
            className="group inline-flex items-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-all hover:opacity-90"
          >
            Analyze my résumé
            <ArrowDown className="h-3.5 w-3.5 transition-transform group-hover:translate-y-0.5" />
          </a>
          <a
            href="#how"
            className="inline-flex items-center gap-2 rounded-md border border-border/70 px-5 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/40"
          >
            How it works
          </a>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border/60 bg-border/60 sm:grid-cols-4">
          {[
            { k: "ATS", v: "Compatibility score" },
            { k: "Skills", v: "Present · missing · gaps" },
            { k: "Format", v: "Structure & readability" },
            { k: "Notes", v: "Actionable editorial feedback" },
          ].map((s) => (
            <div key={s.k} className="bg-card px-4 py-5">
              <p className="font-serif text-2xl italic text-foreground">{s.k}</p>
              <p className="mt-1 text-xs text-muted-foreground">{s.v}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    {
      n: "I",
      icon: FileSearch,
      title: "Submit",
      body: "Upload a PDF or paste your résumé text. Optionally pin a target job description to calibrate the analysis.",
    },
    {
      n: "II",
      icon: Gauge,
      title: "Score",
      body: "The model scores ATS compatibility, content depth, formatting, keyword alignment, and impact — across five honest dimensions.",
    },
    {
      n: "III",
      icon: Sparkles,
      title: "Refine",
      body: "Receive an editorial verdict, a skills audit, and specific, actionable notes. Export the report and iterate.",
    },
  ];

  return (
    <section id="how" className="border-b border-border/60">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="mb-10 flex items-end justify-between border-b border-border/60 pb-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              The method
            </p>
            <h2 className="mt-1 font-serif text-2xl italic text-foreground sm:text-3xl">
              Three movements
            </h2>
          </div>
          <p className="hidden font-mono text-[10px] uppercase tracking-wider text-muted-foreground sm:block">
            No fluff. Just signal.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border/60 bg-border/60 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="bg-card p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="font-serif text-3xl italic text-primary">
                  {s.n}
                </span>
                <s.icon className="h-4 w-4 text-muted-foreground" />
              </div>
              <h3 className="mt-5 font-serif text-lg text-foreground">
                {s.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-foreground/70 text-pretty">
                {s.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Capabilities() {
  const caps = [
    {
      icon: Gauge,
      kicker: "ATS Scoring",
      title: "Honest compatibility scoring",
      body: "Five-dimension verdict — ATS, content, format, keywords, impact — with animated breakdowns and hover verdicts.",
    },
    {
      icon: PenLine,
      kicker: "Cover Letter",
      title: "Drafted from your résumé",
      body: "Generate tailored cover letters in four tones. Each draft draws specific evidence from your experience and the target role.",
    },
    {
      icon: MessageCircleQuestion,
      kicker: "Interview Prep",
      title: "Questions a sharp interviewer asks",
      body: "Get 8–10 résumé-specific questions with why they're asked and how to answer — grounded in your gaps and claims.",
    },
    {
      icon: TrendingUp,
      kicker: "Trend Tracking",
      title: "Watch your ATS score climb",
      body: "Every analysis is saved. A sparkline tracks your score over time so iteration is visible, not invisible.",
    },
    {
      icon: FileDown,
      kicker: "Export",
      title: "PDF & JSON reports",
      body: "Share a polished PDF with a hiring manager, or pull the raw JSON into your own tooling for deeper analysis.",
    },
    {
      icon: Sparkles,
      kicker: "Editorial Notes",
      title: "Notes you can act on",
      body: "Specific, actionable feedback per category — not 'add more keywords' but exactly which keywords and where.",
    },
    {
      icon: Wand2,
      kicker: "Rewrites",
      title: "Sharpen the weak lines",
      body: "The model finds your vaguest verbs and unquantified claims, rewrites them stronger — flagging [X%] placeholders where you should add a number.",
    },
    {
      icon: Type,
      kicker: "Keyword Map",
      title: "Your résumé, annotated",
      body: "See exactly which keywords are present (emerald), missing (red strikethrough), or worth adding (amber) — overlaid on your actual résumé text.",
    },
    {
      icon: Bookmark,
      kicker: "JD Library",
      title: "Saved role descriptions",
      body: "Pin a target job description once, reuse it across analyses to keep keyword calibration consistent across iterations.",
    },
    {
      icon: Layers,
      kicker: "Batch",
      title: "Rank candidates at once",
      body: "Upload 2–5 résumés in one pass. Each is analyzed independently, then ranked by ATS score so you can compare candidates side by side.",
    },
    {
      icon: GitCompare,
      kicker: "Compare",
      title: "Side-by-side diff",
      body: "Pick any two reports and see a delta table — which scores climbed, which fell, and where the skills overlap or diverge.",
    },
    {
      icon: Share2,
      kicker: "Share",
      title: "Public report links",
      body: "Generate a read-only link to any report. Mentors, coaches, or hiring managers can view (but not edit). Revoke anytime.",
    },
    {
      icon: GitCompareArrows,
      kicker: "Before / After",
      title: "Your résumé, rewritten",
      body: "Apply all rewrite suggestions at once and preview the improved résumé side-by-side with the original. Copy the rewritten version with one click.",
    },
    {
      icon: Target,
      kicker: "Role Match",
      title: "How well do you fit the role?",
      body: "Score your résumé against a saved job description — overall fit plus skills, experience, seniority, and keyword fit, with role-specific highlights and concerns.",
    },
    {
      icon: BarChart3,
      kicker: "Density Meter",
      title: "How often each keyword appears",
      body: "See per-keyword frequency in your résumé — which skills you lean on, which are under-mentioned, and which are absent entirely.",
    },
  ];

  return (
    <section id="capabilities" className="border-b border-border/60">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="mb-10 flex items-end justify-between border-b border-border/60 pb-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Capabilities
            </p>
            <h2 className="mt-1 font-serif text-2xl italic text-foreground sm:text-3xl">
              Beyond the score
            </h2>
          </div>
          <p className="hidden font-mono text-[10px] uppercase tracking-wider text-muted-foreground sm:block">
            One résumé in · fifteen tools out
          </p>
        </div>

        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border/60 bg-border/60 sm:grid-cols-2 lg:grid-cols-3">
          {caps.map((c) => (
            <div key={c.kicker} className="group relative bg-card p-6 transition-colors hover:bg-accent/20 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-md border border-border/70 bg-muted/30 transition-colors group-hover:border-primary/40 group-hover:bg-primary/5">
                  <c.icon className="h-4 w-4 text-primary" />
                </span>
                <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                  {c.kicker}
                </span>
              </div>
              <h3 className="mt-5 font-serif text-lg leading-snug text-foreground">
                {c.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-foreground/70 text-pretty">
                {c.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
