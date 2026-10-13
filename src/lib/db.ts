import { PrismaClient } from '@prisma/client'
import fs from 'node:fs'
import path from 'node:path'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

const INIT_STATEMENTS: string[] = [
  "CREATE TABLE \"User\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"email\" TEXT,\n    \"name\" TEXT,\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    \"updatedAt\" DATETIME NOT NULL\n)",
  "CREATE TABLE \"Resume\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"userId\" TEXT,\n    \"fileName\" TEXT NOT NULL,\n    \"fileType\" TEXT NOT NULL DEFAULT 'application/pdf',\n    \"fileSize\" INTEGER NOT NULL DEFAULT 0,\n    \"text\" TEXT NOT NULL,\n    \"wordCount\" INTEGER NOT NULL DEFAULT 0,\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    CONSTRAINT \"Resume_userId_fkey\" FOREIGN KEY (\"userId\") REFERENCES \"User\" (\"id\") ON DELETE SET NULL ON UPDATE CASCADE\n)",
  "CREATE TABLE \"AnalysisReport\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"resumeId\" TEXT NOT NULL,\n    \"jobDescription\" TEXT,\n    \"atsScore\" INTEGER NOT NULL DEFAULT 0,\n    \"contentScore\" INTEGER NOT NULL DEFAULT 0,\n    \"formatScore\" INTEGER NOT NULL DEFAULT 0,\n    \"keywordScore\" INTEGER NOT NULL DEFAULT 0,\n    \"impactScore\" INTEGER NOT NULL DEFAULT 0,\n    \"overallScore\" INTEGER NOT NULL DEFAULT 0,\n    \"summary\" TEXT NOT NULL,\n    \"analysisJson\" TEXT NOT NULL,\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    CONSTRAINT \"AnalysisReport_resumeId_fkey\" FOREIGN KEY (\"resumeId\") REFERENCES \"Resume\" (\"id\") ON DELETE CASCADE ON UPDATE CASCADE\n)",
  "CREATE TABLE \"ShareToken\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"token\" TEXT NOT NULL,\n    \"reportId\" TEXT NOT NULL,\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    \"expiresAt\" DATETIME,\n    \"views\" INTEGER NOT NULL DEFAULT 0,\n    \"lastViewedAt\" DATETIME,\n    CONSTRAINT \"ShareToken_reportId_fkey\" FOREIGN KEY (\"reportId\") REFERENCES \"AnalysisReport\" (\"id\") ON DELETE CASCADE ON UPDATE CASCADE\n)",
  "CREATE TABLE \"RewriteSuggestion\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"reportId\" TEXT NOT NULL,\n    \"original\" TEXT NOT NULL,\n    \"suggested\" TEXT NOT NULL,\n    \"rationale\" TEXT NOT NULL,\n    \"category\" TEXT NOT NULL DEFAULT 'impact',\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    CONSTRAINT \"RewriteSuggestion_reportId_fkey\" FOREIGN KEY (\"reportId\") REFERENCES \"AnalysisReport\" (\"id\") ON DELETE CASCADE ON UPDATE CASCADE\n)",
  "CREATE TABLE \"JobDescription\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"title\" TEXT NOT NULL,\n    \"company\" TEXT,\n    \"content\" TEXT NOT NULL,\n    \"sourceRole\" TEXT,\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    \"updatedAt\" DATETIME NOT NULL\n)",
  "CREATE TABLE \"CoverLetter\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"reportId\" TEXT NOT NULL,\n    \"content\" TEXT NOT NULL,\n    \"tone\" TEXT NOT NULL DEFAULT 'professional',\n    \"wordCount\" INTEGER NOT NULL DEFAULT 0,\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    CONSTRAINT \"CoverLetter_reportId_fkey\" FOREIGN KEY (\"reportId\") REFERENCES \"AnalysisReport\" (\"id\") ON DELETE CASCADE ON UPDATE CASCADE\n)",
  "CREATE TABLE \"InterviewPrep\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"reportId\" TEXT NOT NULL,\n    \"questionsJson\" TEXT NOT NULL,\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    CONSTRAINT \"InterviewPrep_reportId_fkey\" FOREIGN KEY (\"reportId\") REFERENCES \"AnalysisReport\" (\"id\") ON DELETE CASCADE ON UPDATE CASCADE\n)",
  "CREATE TABLE \"Skill\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"reportId\" TEXT NOT NULL,\n    \"name\" TEXT NOT NULL,\n    \"category\" TEXT NOT NULL DEFAULT 'general',\n    \"type\" TEXT NOT NULL DEFAULT 'present',\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    CONSTRAINT \"Skill_reportId_fkey\" FOREIGN KEY (\"reportId\") REFERENCES \"AnalysisReport\" (\"id\") ON DELETE CASCADE ON UPDATE CASCADE\n)",
  "CREATE TABLE \"Feedback\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"reportId\" TEXT NOT NULL,\n    \"category\" TEXT NOT NULL DEFAULT 'general',\n    \"title\" TEXT NOT NULL,\n    \"message\" TEXT NOT NULL,\n    \"severity\" TEXT NOT NULL DEFAULT 'info',\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    CONSTRAINT \"Feedback_reportId_fkey\" FOREIGN KEY (\"reportId\") REFERENCES \"AnalysisReport\" (\"id\") ON DELETE CASCADE ON UPDATE CASCADE\n)",
  "CREATE UNIQUE INDEX \"User_email_key\" ON \"User\"(\"email\")",
  "CREATE INDEX \"Resume_userId_idx\" ON \"Resume\"(\"userId\")",
  "CREATE INDEX \"Resume_createdAt_idx\" ON \"Resume\"(\"createdAt\")",
  "CREATE INDEX \"AnalysisReport_resumeId_idx\" ON \"AnalysisReport\"(\"resumeId\")",
  "CREATE INDEX \"AnalysisReport_createdAt_idx\" ON \"AnalysisReport\"(\"createdAt\")",
  "CREATE UNIQUE INDEX \"ShareToken_token_key\" ON \"ShareToken\"(\"token\")",
  "CREATE UNIQUE INDEX \"ShareToken_reportId_key\" ON \"ShareToken\"(\"reportId\")",
  "CREATE INDEX \"ShareToken_token_idx\" ON \"ShareToken\"(\"token\")",
  "CREATE INDEX \"RewriteSuggestion_reportId_idx\" ON \"RewriteSuggestion\"(\"reportId\")",
  "CREATE INDEX \"JobDescription_createdAt_idx\" ON \"JobDescription\"(\"createdAt\")",
  "CREATE INDEX \"CoverLetter_reportId_idx\" ON \"CoverLetter\"(\"reportId\")",
  "CREATE INDEX \"InterviewPrep_reportId_idx\" ON \"InterviewPrep\"(\"reportId\")",
  "CREATE INDEX \"Skill_reportId_idx\" ON \"Skill\"(\"reportId\")",
  "CREATE INDEX \"Skill_type_idx\" ON \"Skill\"(\"type\")",
  "CREATE INDEX \"Feedback_reportId_idx\" ON \"Feedback\"(\"reportId\")"
];

function dbFilePath(): string | null {
  const url = process.env.DATABASE_URL ?? ''
  const m = url.match(/^file:(.+?)(\?.*)?$/)
  if (!m) return null
  const p = m[1]
  return path.isAbsolute(p) ? p : path.join(process.cwd(), p)
}

function loadInitStatements(): string[] {
  if (INIT_STATEMENTS.length > 0) return INIT_STATEMENTS
  // Local fallback: read prisma/init.sql from disk (dev / self-host).
  for (const candidate of [
    path.join(process.cwd(), 'prisma', 'init.sql'),
  ]) {
    try {
      const sql = fs.readFileSync(candidate, 'utf8')
      const stmts = sql
        .split(/;\s*\n/)
        .map((s) =>
          s
            .split('\n')
            .filter((l) => !l.trim().startsWith('--'))
            .join('\n')
            .trim()
        )
        .filter(Boolean)
      if (stmts.length > 0) return stmts
    } catch {
      // try next candidate
    }
  }
  return []
}

async function ensureTables(client: PrismaClient): Promise<void> {
  const file = dbFilePath()
  // Only SQLite file DBs need boot-strapping; hosted providers manage schema.
  if (!file) return
  try {
    const rows = (await client.$queryRawUnsafe(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='User'"
    )) as unknown[]
    if (rows.length > 0) return
  } catch {
    // DB file missing or unreadable — create parent dir so SQLite can init it.
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true })
    } catch {
      // read-only FS or exists; engine will surface the real error
    }
  }
  const statements = loadInitStatements()
  for (const stmt of statements) {
    try {
      await client.$executeRawUnsafe(stmt)
    } catch (err) {
      // CREATE IF NOT EXISTS races / re-runs must never break boot.
      console.warn('[db] init statement skipped:', (err as Error).message?.slice(0, 120))
    }
  }
}

function createClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })
}

export const db = globalForPrisma.prisma ?? createClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db

// Block module load until the SQLite file is bootstrapped, so the first
// request on a cold serverless instance never races table creation.
// Bounded at 10s; failures degrade to per-route try/catch + persisted:false.
try {
  await Promise.race([
    ensureTables(db),
    new Promise((resolve) => setTimeout(resolve, 10000)),
  ])
} catch (err) {
  console.warn('[db] table init failed (routes will degrade gracefully):', err)
}
