# AI Resume Analyzer

Upload a resume, paste a job description, and get a scored report with keyword gaps, role match, rewrite suggestions, a cover letter, and interview questions. Batch mode scores several resumes against the same role.

This is a full Next.js App Router application with Prisma persistence and a shared report URL. The AI layer sits behind `src/lib/llm.ts`, so the app still works offline through heuristic scoring when no model credentials are present.

## What it produces

`src/app/api/analyze/route.ts` parses the PDF (`src/lib/pdf.ts`), extracts skills and experience, then runs the analysis through `src/lib/llm.ts`. `src/app/api/analyze-batch/route.ts` does the same for a folder of resumes.

Each report saved in the database can be expanded through `/api/reports/[id]/before-after`, `rewrites`, `cover-letter`, `interview-prep`, `role-match`, and `export`, plus `/api/share/[token]` for a read-only shared link. Job descriptions live in their own library at `/api/job-descriptions`, so you do not paste the same text every time.

The UI in `src/components/analyzer/` includes a score gauge, keyword density and highlighting panels, before/after comparison, history, and a share button.

## Run it

```bash
npm install                 # runs prisma generate via postinstall
npx prisma db push
npm run dev                 # http://localhost:3000
```

SQLite is the default through `DATABASE_URL=file:./custom.db` (see `.env.example` if you add one). For model-backed analysis, set `Z_AI_BASE_URL` and `Z_AI_API_KEY`, or drop a local `.z-ai-config` in the project root. With neither, `getZaiClient()` returns null and the route falls back to offline heuristics.

`npm run build` generates the Prisma client and builds Next.js. `npm run lint` runs ESLint.

## Honest limits

Resume text is personal data. The app has no login and no row-level ownership check, so anyone with a report ID or share token can read that report. Run it locally or behind your own auth before exposing it to other people.

AI-generated ATS scores are an opinion, not a fact. Keyword overlap does not tell you whether a recruiter will call, and the offline heuristic path is a demo fallback rather than a serious evaluation model. Uploaded PDFs with unusual layouts or scanned images will extract poorly because `src/lib/pdf.ts` reads text, not pixels.

`.env`, `*.db`, and `.z-ai-config` are gitignored. Local SQLite databases and credentials are not part of the repo.
