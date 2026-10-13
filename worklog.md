# AI Resume Analyzer — Work Log

Project: AI Resume Analyzer (Next.js 16 + TypeScript + Prisma SQLite + z-ai-web-dev-sdk LLM)
Spec source: User-provided project brief (originally Flask/MySQL, adapted to Next.js stack).

---
Task ID: 1
Agent: main
Task: Project exploration + foundation setup (schema, packages, fonts)

Work Log:
- Explored project scaffold: Next.js 16, shadcn/ui (New York), Prisma SQLite, TanStack Query, framer-motion all present.
- Loaded LLM skill docs (z-ai-web-dev-sdk, backend-only, `chat.completions.create`, `thinking: { type: 'disabled' }`).
- Installed `pdf-parse` for server-side PDF text extraction.
- Wrote Prisma schema with 5 models: User, Resume, AnalysisReport, Skill, Feedback.
- Ran `bun run db:push` — SQLite DB synced, Prisma client generated.

Stage Summary:
- DB schema ready. `import { db } from '@/lib/db'` will be used for persistence.
- Next: premium UI (editorial serif + Geist sans), upload + analysis dashboard, API routes with LLM analysis, history.
- Design direction: NOT generic AI-slop. Warm-neutral palette (stone/zinc), single sophisticated accent (deep emerald), Fraunces serif display + Geist sans body + JetBrains Mono for numeric data, thin borders, generous whitespace.

---
Task ID: 2-7
Agent: main
Task: Build premium UI + API routes + LLM integration

Work Log:
- Designed editorial palette in globals.css: warm paper background, deep emerald accent, Fraunces serif + Geist sans + JetBrains Mono.
- Layout loads Fraunces + JetBrains Mono via next/font/google; ThemeProvider (next-themes) for dark mode; Sonner toaster.
- Prisma schema: User, Resume, AnalysisReport, Skill, Feedback — all pushed to SQLite.
- Backend libs: src/lib/pdf.ts (pdf-parse extraction), src/lib/llm.ts (z-ai-web-dev-sdk structured resume analysis with strict JSON schema + safe fallback parsing), src/lib/types.ts.
- API routes: POST /api/analyze (PDF/TXT upload or paste → extract → LLM → persist Resume+Report+Skills+Feedback), GET /api/reports (history list, last 50), GET/DELETE /api/reports/[id].
- UI components: site-header (sticky, wordmark + nav + theme toggle), site-footer (sticky bottom via flex), score-gauge (SVG circular, animated), score-bar (horizontal animated), upload-card (drag&drop + paste tabs + optional job description), report-view (gauge + breakdown + strengths/weaknesses + skills audit + editorial notes), history-list (recent reports with score dots, select/delete), analyzer orchestrator (state, loading animation with 5 steps, toast feedback).
- page.tsx: Hero (editorial serif headline), HowItWorks (3 movements), Analyzer workbench section. Single route at /.
- Lint passes clean. Dev server returns 200.

Stage Summary:
- Full golden path built: upload → analyze → report → history → re-open → delete.
- Next: agent-browser end-to-end verification (render, upload paste flow, responsive, sticky footer), then cron job.

---
Task ID: 8
Agent: main
Task: End-to-end verification with agent-browser + VLM visual QA

Work Log:
- Fixed two bugs surfaced during verification:
  1. pdf-parse v2 API change: no default export → rewrote src/lib/pdf.ts to use `import { PDFParse } from "pdf-parse"` (v2 class-based API: `new PDFParse({ data: Uint8Array }).getText()`).
  2. Sonner toaster mismatch: layout imported radix `Toaster` but code used sonner `toast` → switched to `Toaster as SonnerToaster` from `@/components/ui/sonner`.
  3. Turbopack stale module cache after pdf.ts edit → killed dev server, cleared `.next`, restarted. All routes now 200.
- agent-browser golden path verified: open page → paste résumé → Run Analysis → report renders with ATS 95/100, Overall 82, Content 85, Format 90, Impact 80; strengths (4), weaknesses (4), skills audit (14 present / 5 missing / 3 recommended), 4 editorial notes; history sidebar shows the entry; success toast fires. No console/runtime errors.
- VLM visual QA (desktop): "High-end Editorial" typography, "Sophisticated & Restrained" palette (deep forest greens + warm creams), "Premium & Rhythmic" layout, "successfully avoids the generic AI landing page trap".
- VLM visual QA (mobile 390px): "very clean, readable, properly contained", 2x2 feature grid adapts, no horizontal overflow, no critical issues.
- Sticky footer verified: min-h-screen flex-col + flex-1 main → footer at body bottom (2736px) on long page; structurally sticks on short pages.
- Lint clean (0 errors, 0 warnings).

Stage Summary:
- Production-ready. Golden path works end-to-end. Design is editorial-grade (not AI slop).
- Next: create recurring 15-min webDevReview cron job, then hand off.

---
Task ID: webDevReview-2
Agent: main
Task: webDevReview round 2 — QA + new features (cover letter, interview prep, trend, PDF export) + styling polish

Work Log:
- QA pass (agent-browser): page loads clean, no console/hydration errors, dark mode works, history re-load works, golden path intact. Dev server healthy (all routes 200).
- VLM critique of existing report: recommended (1) richer verdict treatment, (2) premium data viz on score bars, (3) better section spacing/breathing room.

NEW FEATURES BUILT (5):
1. Cover Letter Generator — new "Cover Letter" tab in report view. LLM (z-ai-web-dev-sdk) drafts a tailored cover letter from the résumé + optional job description. 4 tones (professional/enthusiastic/concise/formal) via Select. Persists to new `CoverLetter` Prisma model. Copy/delete, expand/collapse, history of drafts per report. Verified: drafted a 243-word professional letter citing specific résumé evidence ("Acme Corp", "40% bundle reduction", "Lighthouse 62→94", "12 product teams"), signed "Sincerely, Jane Doe".
2. Interview Prep Generator — new "Interview Prep" tab. LLM generates 8-10 resume-specific questions with category (behavioral/technical/experience/motivation/situational), "why you'll be asked", and "how to answer". Persists to new `InterviewPrep` model. Expand questions to see why+approach. Verified: generated 9 questions, all grounded in the résumé (probing the 40% bundle claim, Lighthouse migration, design system conflicts across 12 teams, mentoring approach, TypeScript adoption resistance).
3. ATS Trend Sparkline — new card above history list when ≥2 reports exist. SVG sparkline with gradient area fill, color-coded by trend direction (up=emerald/down=red). Stats: Δ (delta first→last), avg, best. Verified: appears with 2 reports.
4. PDF Export — server-side PDF generation via `pdfkit` (new dep). GET /api/reports/[id]/export → A4 PDF with score row, verdict, strengths/weaknesses, skills audit, editorial notes, page numbers, footer. "PDF" button in report header (alongside JSON export). Verified: 2-page PDF (4947 bytes), VLM judged it "highly readable, exceptionally well-structured, very professional and editorial".
5. Capabilities section — new marketing section on the landing page ("Beyond the score") with 6 capability cards (ATS Scoring, Cover Letter, Interview Prep, Trend Tracking, Export, Editorial Notes). Hover lift states. Section renumbered to "03 — Analyzer".

STYLING POLISH:
- Report refactored into tabbed layout (Analysis / Cover Letter / Interview Prep) with animated underline (layoutId).
- Score hero block upgraded: rounded-xl card with gradient bg + blurred emerald glow, verdict now wrapped in serif quotes with emerald accents.
- Score bars upgraded: gradient fills (per-score-tier color), animated shimmer on hover, hover verdict text ("Content is a clear strength — lead with it." etc.), larger numeric display.
- Cards use rounded-xl, hover shadow on feedback notes, better section spacing (space-y-7).
- New API routes: /api/reports/[id]/cover-letter (GET/POST/DELETE), /api/reports/[id]/interview-prep (GET/POST/DELETE), /api/reports/[id]/export (GET).

BUGS FIXED:
- Hydration error: `<button>` nested in `<button>` in cover-letter-panel + interview-prep-panel set headers → converted outer `<button>` to `<div role="button" tabIndex={0}>` with onKeyDown handler. Lint clean, no hydration errors.
- Turbopack stale module cache after adding llm.ts exports → killed dev server, cleared .next, restarted.

VERIFICATION:
- agent-browser golden path: reload → click history → Cover Letter tab → Draft → 243-word letter renders; Interview Prep tab → Generate → 9 questions render with categories + expandable why/approach; PDF button → downloads valid 2-page PDF; second analysis run → ATS Trend sparkline appears with Δ/avg/best.
- VLM: report view "truly premium editorial territory... high-end digital magazine"; PDF export "highly readable, exceptionally well-structured"; mobile 390px "highly responsive and clean".
- Lint: 0 errors, 0 warnings. All routes 200. No console/hydration errors.

Stage Summary:
- App significantly expanded: from 1 feature (analysis) to 5 (analysis + cover letter + interview prep + trend + PDF export).
- Styling elevated from "good" to "truly premium editorial" per VLM.
- All new features verified end-to-end via agent-browser.
- DB now has 7 models (added CoverLetter, InterviewPrep).
- Next possible features for a future round: batch/multi-file analysis, résumé comparison/diff, saved job descriptions library, shareable report links, résumé rewriting suggestions, ATS keyword highlighting overlay on the résumé text.

---
Task ID: webDevReview-3
Agent: main
Task: webDevReview round 3 — QA + 3 new features (rewrites, keyword map, JD library) + styling polish

Work Log:
- QA pass (agent-browser): page loads clean, no console/hydration errors, all routes 200, lint clean. App stable from round 2.

NEW FEATURES BUILT (3):
1. Résumé Rewriting Suggestions — new "Rewrites" tab in report view. LLM (z-ai-web-dev-sdk) finds the 6-10 weakest lines (vague verbs, unquantified claims, missing keywords) and rewrites them stronger, categorizing each by impact/clarity/keyword/quantification/verb. Persists to new `RewriteSuggestion` Prisma model. Each suggestion shows original (strikethrough, destructive) → suggested (emerald) with arrow, category badge, rationale, copy button. Verified: generated 4 rewrites for the test résumé — e.g. "Led migration..." → "Architected and executed migration..." (VERB), "Built and maintained the company design system..." → "Engineered and scaled... serving [X] developers" (QUANTIFICATION, with placeholder). Regenerate/Clear buttons.
2. ATS Keyword Highlighter — new "Keyword Map" tab. Renders the actual résumé text with keywords color-coded: present=emerald bg/border, missing=red strikethrough, recommended=amber. Filter legend (All/Present/Missing/Recommended) with live counts — clicking a filter dims non-matching highlights. Uses a single combined word-boundary regex (longest-match-first to avoid "Type" beating "TypeScript"). Verified via VLM: "highlighting is visible and clear, emerald present + red strikethrough missing provide strong visual contrast, filter legend is highly usable".
3. Saved Job Descriptions Library — new "Library" button next to the job description textarea in the upload card. Opens a 2-column Dialog: left = saved JDs list (title, company, content preview, date, apply/delete), right = save form (title, company, content). New `JobDescription` Prisma model. Clicking a saved JD applies it to the textarea + closes the dialog + toast. Verified: saved a "Senior Frontend Engineer" JD (Vercel), it appeared in the list, clicking applied it to the analyzer.

NEW API ROUTES (4):
- GET/POST/DELETE /api/reports/[id]/rewrites
- GET/POST /api/job-descriptions
- GET/PATCH/DELETE /api/job-descriptions/[id]
- Also extended GET /api/reports/[id] to return resume.text (for keyword map).

STYLING POLISH:
- Report view now has 5 tabs (Analysis, Cover Letter, Interview Prep, Rewrites, Keyword Map) with animated underline.
- Rewrites panel: strikethrough original + emerald suggested + arrow + category dot + rationale on muted footer.
- Keyword Map: pill-style filter legend with colored dots + live counts, monospace résumé text with highlighted spans, hint footer legend.
- JD Library: 2-column modal (list + form), scroll-thin custom scrollbar, hover lift on list items, active check mark.
- Capabilities section expanded from 6 to 9 cards (added Rewrites, Keyword Map, JD Library). Tagline "One résumé in · nine tools out".

BUGS FIXED:
- Prisma client stale after schema push (rewriteSuggestion undefined) → ran `bun run db:generate`, then killed dev server + cleared .next + restarted (Turbopack stale cache pattern).
- a11y warning: DialogContent missing Description → added `<DialogDescription>` to JD library dialog.

VERIFICATION:
- agent-browser golden path for all 3 new features: Keyword Map renders with highlights + filters work; Rewrites generate 4 categorized suggestions with rationales; JD Library save → apply → textarea populated + toast fires.
- VLM: keyword map "highlighting visible and clear", filter legend "highly usable".
- Lint: 0 errors, 0 warnings. All routes 200. No console/hydration/a11y warnings after fixes.

Stage Summary:
- App now has 8 features: analysis, cover letter, interview prep, ATS trend, PDF/JSON export, rewrites, keyword map, JD library.
- DB now has 9 models (added RewriteSuggestion, JobDescription).
- Report view is a 5-tab workbench.
- Next possible features for a future round: batch/multi-file analysis, résumé comparison/diff, shareable report links, résumé before/after preview, ATS keyword density meter, role-match score vs saved JD, multi-user accounts.

---
Task ID: webDevReview-4
Agent: main
Task: webDevReview round 4 — QA + 3 new features (shareable links, comparison/diff, batch analysis) + styling polish

Work Log:
- QA pass (agent-browser): page loads clean, no errors, lint clean, all routes 200. App stable from round 3 (8 features).

NEW FEATURES BUILT (3):
1. Shareable Report Links — "Share" button in the report header opens a dialog to create/revoke a public read-only link. New `ShareToken` Prisma model (token, reportId unique, expiresAt optional, views counter, lastViewedAt). Share view at `/?share=TOKEN` renders a full read-only report (score gauge, verdict, breakdown, strengths/weaknesses, skills audit) with a "SHARED REPORT · N views · BACK TO ANALYZER" banner. View counter increments on each load. Verified: created link `?share=wccglwTl2daD`, share view rendered with ATS 95, verdict, scores; views=1→2 on reload. VLM: "clearly designated as shared, read-only, highly polished and professional".
2. Résumé Comparison/Diff — new "Compare" mode in the analyzer (mode toggle: Single / Batch / Compare). Pick any 2 reports via Select dropdowns. Renders: delta table (Dimension | A | Δ | B) with up/down arrows + color (green up / red down / muted equal) across 6 scores; side-by-side strengths/weaknesses cards (A vs B); skills overlap section (Only in A / Shared / Only in B). Pre-selects the 2 most recent reports. Verified: compared report A (95) vs report B (65), deltas showed ATS -30, Overall -24, Content -35, Format -15, Keywords -20, Impact -35. VLM: "delta table highly effective with clear red down / green up arrows, well-structured layout, natural reading flow".
3. Batch Multi-File Analysis — new "Batch" mode. Drag/drop or browse 2-5 PDFs/TXTs. Per-file status (pending/analyzing/done/error) with live result cards (ATS score + summary once done). Progress bar with 5 steps. On completion, all results added to history and first one auto-loaded. New `/api/analyze-batch` route (maxDuration 300s, processes files sequentially, persists each as Resume+Report+Skills+Feedback). Verified via direct API call: 2 files (cv1.txt=95, cv2.txt=65) both analyzed and ranked correctly.

NEW API ROUTES (3):
- GET/POST/DELETE /api/reports/[id]/share (create/get/revoke share token)
- GET /api/share/[token] (public read-only report fetch + view counter increment)
- POST /api/analyze-batch (multi-file analysis, up to 5 files)

STYLING POLISH:
- Mode toggle: pill-style segmented control (Single / Batch / Compare) with badges ("2–5", "need 2" when compare disabled). Active tab has card bg + shadow.
- Share dialog: link box with monospace URL + copy button, 3-stat grid (Views/Created/Last view), Open + Revoke buttons, empty state with create CTA.
- Share view: dedicated full-page read-only layout (own header/footer via AppShell), SHARED REPORT banner with view count, score hero with gradient + glow, CTA "Run your own analysis" at bottom.
- Comparison: delta table with grid layout, trend arrows (ArrowUp/ArrowDown/Minus) color-coded, side-by-side cards with letter badges (A/B), skills overlap with 3 columns.
- Batch: per-file cards with status icons (CheckCircle2/XCircle/Loader2/FileText), colored borders by status, progress bar with 5 segments.
- Capabilities section expanded from 9 to 12 cards (added Batch, Compare, Share). Tagline "One résumé in · twelve tools out".

ARCHITECTURE:
- New `AppShell` client component: reads `useSearchParams`, renders ShareGate (full share view) when `?share=TOKEN` present, else renders children (landing page). Wrapped in Suspense in page.tsx.
- Mode state in Analyzer orchestrator: "single" | "batch" | "compare" with animated transitions.

BUGS FIXED:
- Prisma client stale after adding ShareToken model (db.shareToken undefined) → killed dev server, cleared .next, restarted (the Turbopack stale-cache pattern from round 3).
- Stale Fast Refresh error after page.tsx refactor → cleared on fresh reload.

VERIFICATION:
- agent-browser golden path for all 3 new features: Share button → create link → share view renders read-only with view counter; Compare mode → delta table + side-by-side cards + skills overlap render with correct deltas; Batch API → 2 files analyzed and ranked (95 vs 65).
- VLM: comparison view "highly effective, clear visual indicators, well-structured"; share view "clearly read-only, highly polished and professional"; mobile comparison "fully responsive, no horizontal overflow".
- Lint: 0 errors, 0 warnings. All routes 200. No console/hydration errors.

Stage Summary:
- App now has 11 features: analysis, cover letter, interview prep, ATS trend, PDF/JSON export, rewrites, keyword map, JD library, shareable links, comparison/diff, batch analysis.
- DB now has 10 models (added ShareToken).
- Report view is a 5-tab workbench + 3 analyzer modes (single/batch/compare).
- Landing page Capabilities section has 12 cards. Tagline "One résumé in · twelve tools out".
- Next possible features for a future round: résumé before/after preview with applied rewrites, ATS keyword density meter, role-match score vs saved JD, multi-user accounts, recruiter-mode (anonymized blind review), résumé version branching, scheduled re-analysis, export to LinkedIn profile.

---
Task ID: webDevReview-5
Agent: main
Task: webDevReview round 5 — QA + 3 new features (before/after preview, role-match score, keyword density) + styling polish

Work Log:
- QA pass (agent-browser): page loads clean, no errors, lint clean, all routes 200. App stable from round 4 (11 features).

NEW FEATURES BUILT (3):
1. Résumé Before/After Preview — new "Before/After" tab in report view. GET /api/reports/[id]/before-after returns original + "after" text (all rewrite suggestions applied via string replacement). Split view (Before | arrow | After) with monospace text, word counts, and "X/7 applied" summary bar. Toggle between Split and After-only views. Copy-after button. Verified: 7/7 rewrites applied, Before=158 words → After=186 words, with rewritten lines visible ("Led migration" → "Architected and executed migration", "[X%]" placeholders preserved).
2. Role-Match Score vs Saved JD — new "Role Match" tab. LLM (generateRoleMatch) scores résumé vs a saved JD on 5 dimensions: overallFit, skillsFit, experienceFit, seniorityFit, keywordFit. Renders 5 circular mini-gauges (110px overall + 4×88px sub), verdict in serif quotes, role-specific highlights/concerns, matched/missing skills chips. Pre-selects the most recent saved JD via Select dropdown. Verified: scored the Jane Doe résumé against "Senior Frontend Engineer · Vercel" JD → Overall 85, Skills 90, Experience 85, Seniority 90, Keywords 95. Verdict: "Jane is a strong senior frontend candidate with direct experience building design systems and leading React migrations..." Highlights: design system across 12 teams, bundle 40%/Lighthouse 62→94, mentored 4 engineers. Concerns: "No explicit mention of Next.js in experience section". VLM: "highly effective gauges, well-balanced highlight/concern layout, clear green color palette".
3. ATS Keyword Density Meter — new "Density" tab. Pure client-side computation (no LLM) of per-keyword frequency in the résumé text. Aggregate stats: total mentions, avg density %, present count, missing count. Per-keyword list with animated horizontal bars (color-coded by status: present=emerald, missing=red, recommended=amber), count, density %. Sorted: present (by count desc), then missing, then recommended. Verified: 16 mentions, 0.78% avg density, 13 present, 5 missing, 21 keywords total. "React" 3× (1.90%), "TypeScript" 2× (1.27%), "JavaScript" 1× (0.63%).

NEW API ROUTES (2):
- GET /api/reports/[id]/before-after (returns original + after text with rewrites applied)
- GET/POST /api/reports/[id]/role-match (POST runs LLM role-match scoring; accepts jobDescriptionId or jobDescription text, falls back to report's stored JD)

STYLING POLISH:
- Report view expanded from 5 to 8 tabs (added Before/After, Density, Role Match). Tab nav made horizontally scrollable with scroll-thin style, icon-only on mobile (labels `hidden sm:inline`), shrink-0 to prevent squashing. Tab gap reduced to 0.5 for tighter fit.
- Before/After: split grid (Before | arrow | After) with bg-border/60 divider trick, primary-tinted After column, monospace text, scroll-thin max-h-520px, word counts in headers.
- Role Match: 5 circular mini-gauges (gradient hero card), verdict in serif quotes with emerald accents, 2-col highlights (emerald) + concerns (destructive) panels, matched/missing skills chips, "scored against" footer.
- Density: 4-cell aggregate stats grid, per-keyword list with status dot + label + animated bar + count + density %, color-coded by status, hint footer legend.
- Capabilities section expanded from 12 to 15 cards (added Before/After, Role Match, Density Meter). Tagline "One résumé in · fifteen tools out".

BUGS FIXED:
- Turbopack stale module cache after adding generateRoleMatch to llm.ts ("generateRoleMatch is not a function") → killed dev server, cleared .next, restarted (the recurring stale-cache pattern).
- Tab overflow on narrower viewports: ROLE MATCH tab (8th) was covered by sticky aside → fixed by making tab nav `overflow-x-auto scroll-thin` with `shrink-0` tabs and icon-only on mobile.

VERIFICATION:
- agent-browser golden path for all 3 new features: Before/After shows 7/7 applied with split + after-only views; Role Match scored 85% overall with 5 gauges + verdict + highlights/concerns; Density shows 16 mentions / 0.78% avg / 21 keywords with animated bars.
- VLM: role match "highly effective gauges, well-balanced highlight/concern layout"; mobile tab bar "usable and clean, 8 icon-only tabs fit comfortably".
- Lint: 0 errors, 0 warnings. All routes 200. No console/hydration errors.

Stage Summary:
- App now has 14 features: analysis, cover letter, interview prep, ATS trend, PDF/JSON export, rewrites, keyword map, JD library, shareable links, comparison/diff, batch analysis, before/after preview, role-match score, keyword density meter.
- Report view is an 8-tab workbench + 3 analyzer modes (single/batch/compare).
- Landing page Capabilities section has 15 cards. Tagline "One résumé in · fifteen tools out".
- Next possible features for a future round: résumé version branching (fork from a report, re-analyze the edited "after" text), recruiter-mode (anonymized blind review hiding name/contact), scheduled re-analysis reminder, export to LinkedIn profile JSON, multi-user accounts with per-user history, résumé template generator from the rewritten version, A/B comparison of two rewrites for the same line.

---
Task ID: vercel-deploy-1
Agent: main
Task: Make it work properly on Vercel (user: "build it on vercel, make it work")

Work Log:
- Build fixes: `build` is now `prisma generate && next build` (+ postinstall); dropped the stale standalone cp hack. All 15 API routes got `force-dynamic`. Batch maxDuration 300->60 (plan ceiling).
- No hosted DB (user chose skip): SQLite now self-boots on /tmp from DDL embedded in src/lib/db.ts (top-level await, 10s cap, per-route try/catch fallback intact).
- AI on Vercel: z-ai-web-dev-sdk only reads .z-ai-config files, so added env-var path (Z_AI_BASE_URL/Z_AI_API_KEY/Z_AI_MODEL) + model injection via complete() helper in src/lib/llm.ts.
- PDF lib swapped pdf-parse -> unpdf (pdf-parse v2 needs DOMMatrix, crashes all serverless invocations).
- NVIDIA key: correct host is integrate.api.nvidia.com (integrator.* is NXDOMAIN); llama-3.1-70b is EOL, now using moonshotai/kimi-k3.
- Live verification: AI analysis (editorial summary), cover letter (214w grounded), role-match (88), all 200 + persisted per-instance. History/share/rewrites verified locally on fresh DB.
- KNOWN LIMIT: /tmp is per-instance, so history/share/JD-library miss across instances (404s observed). Needs hosted Postgres (Neon URL -> switch provider, push, redeploy) for real persistence.

---
Task ID: vercel-deploy-2 (speed fix)
- User screenshot: JSON.parse error + "so slow". Root cause: Kimi K3 via NVIDIA took >60s, Vercel killed with 504 HTML, client res.json() blew up.
- Fixes: max_tokens 2500 ceiling + temp 0.3 in complete(); trimmed prompt slices (resume 12k->7k/6k, JD 4k->2.5k); client parses text-first with human timeout message; unpersisted reports no longer poison history.
- Model: kimi-k3 too slow/flaky; probed account entitlements (mistral-large-2, kimi-k2.6, gemma-3-12b all 404 for this key). openai/gpt-oss-20b returns clean JSON in ~2s. Z_AI_MODEL now gpt-oss-20b.
- Live: full analysis 200 in ~18s, persisted. PDF lib already unpdf (DOMMatrix crash fixed prior deploy).

---
Task ID: vercel-deploy-3 (all tabs stateless)
- Cross-instance /tmp DB made every follow-up tab 404. Fix: tabs no longer need the DB.
- New src/lib/report-input.ts (body resumeText preferred, DB fallback, best-effort persist) + src/lib/local-cache.ts (browser mirror) + src/lib/report-pdf.ts (extracted builder).
- Stateless: cover/prep/rewrites/role-match POSTs accept resumeText; before-after POST {originalText, rewrites}; export POST full payload; analyze echoes resume text.
- Frontend: panels send resume text, mirror artifacts to localStorage, export downloads via POST blob, history merges server+cache.
- Rewrites needed slimming (4-6 items, 1500 tokens) to fit 60s; model gpt-oss-20b.
- Live verified: analysis 200, cover 300w, prep 9Q, rewrites 4, role-match 95, before-after 4/4, export PDF 5.3KB.

---
Task ID: vercel-deploy-4 (real-resume timeout)
- User pasted a real PDF + JD, got timeout message. Logs: full 60s Vercel timeout. gpt-oss-20b too slow on real-size outputs.
- Probed account-entitled models: nemotron-3.5-lightning-30b-a3b returns clean JSON in ~16s. Switched Z_AI_MODEL to it.
- Trimmed analysis output: strengths/weaknesses 3-4, feedback exactly 5-6 (cap 12->6).
- Live with 300-word SDE resume + JD: 200 in 8.9s, ATS 92, 5 feedback items.
