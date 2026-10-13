import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const item = await db.jobDescription.findUnique({ where: { id } });
    if (!item) return NextResponse.json({ error: "Not found." }, { status: 404 });
    return NextResponse.json({
      id: item.id,
      title: item.title,
      company: item.company,
      content: item.content,
      sourceRole: item.sourceRole,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    });
  } catch (err) {
    console.error("[jd/[id] GET]", err);
    return NextResponse.json({ error: "Failed to load." }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const data: Record<string, string | null> = {};
    if (typeof body.title === "string") data.title = body.title.trim();
    if (typeof body.company === "string") data.company = body.company.trim();
    if (typeof body.content === "string") data.content = body.content.trim();
    if (typeof body.sourceRole === "string") data.sourceRole = body.sourceRole.trim();

    const updated = await db.jobDescription.update({ where: { id }, data });
    return NextResponse.json({
      id: updated.id,
      title: updated.title,
      company: updated.company,
      content: updated.content,
      sourceRole: updated.sourceRole,
      updatedAt: updated.updatedAt,
    });
  } catch (err) {
    console.error("[jd/[id] PATCH]", err);
    return NextResponse.json({ error: "Failed to update." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await db.jobDescription.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[jd/[id] DELETE]", err);
    return NextResponse.json({ error: "Failed to delete." }, { status: 500 });
  }
}
