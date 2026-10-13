import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { randomBytes } from "crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET — return the existing share token (if any) for this report
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const existing = await db.shareToken.findUnique({ where: { reportId: id } });
    if (!existing) return NextResponse.json({ token: null });
    return NextResponse.json({
      token: existing.token,
      createdAt: existing.createdAt,
      views: existing.views,
      lastViewedAt: existing.lastViewedAt,
    });
  } catch (err) {
    console.error("[share GET]", err);
    return NextResponse.json({ error: "Failed." }, { status: 500 });
  }
}

// POST — create a new share token (or return existing)
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const report = await db.analysisReport.findUnique({ where: { id } });
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    const existing = await db.shareToken.findUnique({ where: { reportId: id } });
    if (existing) {
      return NextResponse.json({
        token: existing.token,
        createdAt: existing.createdAt,
        views: existing.views,
        lastViewedAt: existing.lastViewedAt,
      });
    }

    const token = randomBytes(9).toString("base64url").replace(/[-_]/g, "").slice(0, 12);
    const created = await db.shareToken.create({
      data: { token, reportId: id },
    });

    return NextResponse.json({
      token: created.token,
      createdAt: created.createdAt,
      views: 0,
      lastViewedAt: null,
    });
  } catch (err) {
    console.error("[share POST]", err);
    return NextResponse.json({ error: "Failed to create share link." }, { status: 500 });
  }
}

// DELETE — revoke the share token
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await db.shareToken.deleteMany({ where: { reportId: id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[share DELETE]", err);
    return NextResponse.json({ error: "Failed to revoke." }, { status: 500 });
  }
}
