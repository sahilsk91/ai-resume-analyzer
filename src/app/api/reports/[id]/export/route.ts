import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import PDFDocument from "pdfkit";

export const runtime = "nodejs";
export const maxDuration = 30;

const ACCENT: [number, number, number] = [42, 122, 92]; // deep emerald
const INK: [number, number, number] = [40, 38, 36];
const MUTED: [number, number, number] = [120, 116, 112];

function hex(i: number) {
  return Math.max(0, Math.min(255, Math.round(i)));
}
function rgb(c: [number, number, number]) {
  return { red: hex(c[0]), green: hex(c[1]), blue: hex(c[2]) };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const report = await db.analysisReport.findUnique({
      where: { id },
      include: { resume: true, skills: true, feedback: { orderBy: { createdAt: "asc" } } },
    });
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    let extra: { strengths?: string[]; weaknesses?: string[] } = {};
    try {
      extra = JSON.parse(report.analysisJson);
    } catch {
      /* noop */
    }

    const skills = {
      present: report.skills.filter((s) => s.type === "present").map((s) => s.name),
      missing: report.skills.filter((s) => s.type === "missing").map((s) => s.name),
      recommended: report.skills.filter((s) => s.type === "recommended").map((s) => s.name),
    };

    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 64, bottom: 64, left: 64, right: 64 },
      info: {
        Title: `Ledger Resume Report — ${report.resume.fileName}`,
        Author: "Ledger — AI Resume Analyzer",
        Subject: "ATS analysis report",
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));

    const done = new Promise<Buffer>((resolve) => {
      doc.on("end", () => resolve(Buffer.concat(chunks)));
    });

    const ink = rgb(INK);
    const accent = rgb(ACCENT);
    const muted = rgb(MUTED);
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    // Header band
    doc
      .fontSize(9)
      .fillColor(muted)
      .font("Helvetica")
      .text("LEDGER · RESUME INTELLIGENCE", 64, 50, { width: pageWidth });

    doc
      .fontSize(26)
      .font("Helvetica-Bold")
      .fillColor(ink)
      .text("Resume Analysis Report", 64, 70, { width: pageWidth });

    // Metadata line
    doc
      .fontSize(9)
      .font("Helvetica")
      .fillColor(muted)
      .text(
        `${report.resume.fileName}  ·  ${report.resume.wordCount.toLocaleString()} words  ·  Generated ${new Date(report.createdAt).toLocaleString()}`,
        64,
        104,
        { width: pageWidth }
      );

    // Divider
    doc
      .moveTo(64, 124)
      .lineTo(doc.page.width - 64, 124)
      .lineWidth(0.5)
      .strokeColor(muted)
      .stroke();

    let y = 140;

    // Score block — two columns
    const scoreRow = (label: string, value: number, x: number, w: number) => {
      doc
        .fontSize(8)
        .font("Helvetica")
        .fillColor(muted)
        .text(label.toUpperCase(), x, y, { width: w });
      doc
        .fontSize(22)
        .font("Helvetica-Bold")
        .fillColor(value >= 80 ? accent : value >= 65 ? rgb([140, 110, 50]) : value >= 45 ? rgb([150, 100, 60]) : rgb([180, 70, 50]))
        .text(String(value), x, y + 12, { width: w });
      doc
        .fontSize(7)
        .font("Helvetica")
        .fillColor(muted)
        .text("/ 100", x, y + 38, { width: w });
    };

    scoreRow("ATS Compatibility", report.atsScore, 64, pageWidth * 0.2);
    scoreRow("Overall", report.overallScore, 64 + pageWidth * 0.2, pageWidth * 0.2);
    scoreRow("Content", report.contentScore, 64 + pageWidth * 0.4, pageWidth * 0.2);
    scoreRow("Format", report.formatScore, 64 + pageWidth * 0.6, pageWidth * 0.2);
    scoreRow("Impact", report.impactScore, 64 + pageWidth * 0.8, pageWidth * 0.2);
    y += 56;

    // Verdict
    doc
      .fontSize(8)
      .font("Helvetica")
      .fillColor(muted)
      .text("THE VERDICT", 64, y, { width: pageWidth });
    y += 14;
    doc
      .fontSize(11)
      .font("Helvetica")
      .fillColor(ink)
      .text(report.summary, 64, y, { width: pageWidth, lineGap: 2 });
    y += doc.heightOfString(report.summary, { width: pageWidth, lineGap: 2 }) + 24;

    // Strengths / Weaknesses
    const colW = (pageWidth - 16) / 2;
    const drawList = (
      title: string,
      items: string[],
      x: number,
      color: typeof accent
    ) => {
      doc
        .fontSize(9)
        .font("Helvetica-Bold")
        .fillColor(ink)
        .text(title, x, y, { width: colW });
      doc
        .moveTo(x, y + 14)
        .lineTo(x + colW, y + 14)
        .lineWidth(0.5)
        .strokeColor(muted)
        .stroke();
      let ly = y + 22;
      items.forEach((s, i) => {
        doc
          .fontSize(8)
          .font("Helvetica")
          .fillColor(color)
          .text(i + 1 + ".", x, ly, { width: 14 });
        doc
          .fontSize(8)
          .font("Helvetica")
          .fillColor(ink)
          .text(s, x + 14, ly, { width: colW - 14, lineGap: 1.5 });
        ly += doc.heightOfString(s, { width: colW - 14, lineGap: 1.5 }) + 8;
      });
    };

    drawList("Strengths", extra.strengths ?? [], 64, accent);
    drawList("Weaknesses", extra.weaknesses ?? [], 64 + colW + 16, rgb([180, 70, 50]));
    y += Math.max(
      22 + (extra.strengths?.length ?? 0) * 30,
      22 + (extra.weaknesses?.length ?? 0) * 30
    ) + 16;

    // Skills audit
    if (y > doc.page.height - 200) {
      doc.addPage();
      y = 64;
    }
    doc
      .fontSize(9)
      .font("Helvetica-Bold")
      .fillColor(ink)
      .text("Skills Audit", 64, y, { width: pageWidth });
    doc
      .moveTo(64, y + 14)
      .lineTo(doc.page.width - 64, y + 14)
      .lineWidth(0.5)
      .strokeColor(muted)
      .stroke();
    y += 24;

    const skillBlock = (label: string, items: string[], x: number, w: number, color: typeof accent) => {
      doc
        .fontSize(8)
        .font("Helvetica-Bold")
        .fillColor(muted)
        .text(`${label.toUpperCase()} (${items.length})`, x, y, { width: w });
      const text = items.length ? items.join(" · ") : "—";
      doc
        .fontSize(8)
        .font("Helvetica")
        .fillColor(ink)
        .text(text, x, y + 14, { width: w, lineGap: 1.5 });
    };
    const colW3 = (pageWidth - 32) / 3;
    skillBlock("Present", skills.present, 64, colW3, accent);
    skillBlock("Missing", skills.missing, 64 + colW3 + 16, colW3, rgb([180, 70, 50]));
    skillBlock("Recommended", skills.recommended, 64 + (colW3 + 16) * 2, colW3, rgb([140, 110, 50]));
    y += 14 + Math.max(
      doc.heightOfString(skills.present.join(" · ") || "—", { width: colW3, lineGap: 1.5 }),
      doc.heightOfString(skills.missing.join(" · ") || "—", { width: colW3, lineGap: 1.5 }),
      doc.heightOfString(skills.recommended.join(" · ") || "—", { width: colW3, lineGap: 1.5 })
    ) + 20;

    // Editorial notes
    if (report.feedback.length) {
      if (y > doc.page.height - 160) {
        doc.addPage();
        y = 64;
      }
      doc
        .fontSize(9)
        .font("Helvetica-Bold")
        .fillColor(ink)
        .text("Editorial Notes", 64, y, { width: pageWidth });
      doc
        .moveTo(64, y + 14)
        .lineTo(doc.page.width - 64, y + 14)
        .lineWidth(0.5)
        .strokeColor(muted)
        .stroke();
      y += 24;

      report.feedback.forEach((f) => {
        if (y > doc.page.height - 80) {
          doc.addPage();
          y = 64;
        }
        const sev =
          f.severity === "critical" ? rgb([180, 70, 50]) :
          f.severity === "warning" ? rgb([140, 110, 50]) :
          f.severity === "success" ? accent :
          rgb([80, 100, 130]);
        doc
          .roundedRect(64, y, 4, 4, 1)
          .fillColor(sev)
          .fill();
        doc
          .fontSize(9)
          .font("Helvetica-Bold")
          .fillColor(ink)
          .text(f.title, 74, y, { width: pageWidth - 10 });
        doc
          .fontSize(7)
          .font("Helvetica")
          .fillColor(muted)
          .text(`${f.category.toUpperCase()} · ${f.severity.toUpperCase()}`, 74, y + 12, { width: pageWidth - 10 });
        doc
          .fontSize(8)
          .font("Helvetica")
          .fillColor(ink)
          .text(f.message, 74, y + 24, { width: pageWidth - 10, lineGap: 1.5 });
        y += 24 + doc.heightOfString(f.message, { width: pageWidth - 10, lineGap: 1.5 }) + 14;
      });
    }

    // Footer on every page
    const pages = doc.bufferedPageCount + 1;
    for (let i = 0; i < pages; i++) {
      doc.switchToPage(i);
      doc
        .fontSize(7)
        .font("Helvetica")
        .fillColor(muted)
        .text(
          `Ledger · AI Resume Analyzer  ·  Page ${i + 1} of ${pages}  ·  Generated ${new Date().toLocaleDateString()}`,
          64,
          doc.page.height - 40,
          { width: pageWidth, align: "left" }
        );
    }

    doc.end();
    const pdfBuffer = await done;

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="ledger-report-${report.resume.fileName.replace(/\.[^.]+$/, "")}.pdf"`,
      },
    });
  } catch (err) {
    console.error("[export PDF]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "PDF export failed." },
      { status: 500 }
    );
  }
}
