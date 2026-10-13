import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET — list all saved job descriptions
export async function GET() {
  try {
    const items = await db.jobDescription.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({
      jobDescriptions: items.map((j) => ({
        id: j.id,
        title: j.title,
        company: j.company,
        content: j.content,
        sourceRole: j.sourceRole,
        createdAt: j.createdAt,
        updatedAt: j.updatedAt,
      })),
    });
  } catch (err) {
    console.error("[jd GET]", err);
    return NextResponse.json({ error: "Failed to load job descriptions." }, { status: 500 });
  }
}

// POST — save a new job description
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const content = String(body.content || "").trim();
    const title = String(body.title || "").trim();
    const company = body.company ? String(body.company).trim() : null;
    const sourceRole = body.sourceRole ? String(body.sourceRole).trim() : null;

    if (!content || content.length < 30) {
      return NextResponse.json(
        { error: "Job description content must be at least 30 characters." },
        { status: 422 }
      );
    }
    if (!title) {
      return NextResponse.json({ error: "Title is required." }, { status: 422 });
    }

    const created = await db.jobDescription.create({
      data: { title, company, content, sourceRole },
    });
    return NextResponse.json({
      id: created.id,
      title: created.title,
      company: created.company,
      content: created.content,
      sourceRole: created.sourceRole,
      createdAt: created.createdAt,
    });
  } catch (err) {
    console.error("[jd POST]", err);
    return NextResponse.json({ error: "Failed to save job description." }, { status: 500 });
  }
}
