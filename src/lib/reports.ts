import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import ExcelJS from "exceljs";
import type { Overview } from "@/services/data";
import { aggregate } from "./attendance";
import { readFile } from "node:fs/promises";
import path from "node:path";
export async function exportReport(
  rows: Overview["rows"],
  format: "pdf" | "xlsx",
  kind: string,
  finalizedClasses?: number,
) {
  const logo = await readFile(
    path.join(process.cwd(), "public", "assets", "kadpoly-logo.jpg"),
  );
  const generated = new Date().toLocaleString("en-GB", {
      timeZone: "Africa/Lagos",
    }),
    totals = aggregate(rows);
  const headers = [
    "S/N",
    "Matriculation number",
    "Student name",
    "Course",
    "Session",
    "Held",
    "Attended",
    "Percentage",
    "Status",
    "Threshold",
  ];
  const values = rows.map((r, i) => [
    i + 1,
    r.matricNumber,
    r.studentName,
    `${r.courseCode} — ${r.courseTitle}`,
    r.sessionName,
    r.held,
    r.attended,
    r.percentage === null ? "Not Available" : `${r.percentage}%`,
    r.status,
    `${r.threshold}%`,
  ]);
  const info = rows[0];
  const singleOffering = new Set(rows.map((r) => r.assignmentId)).size === 1;
  const reportContext = !info
    ? "No matching records"
    : kind === "student" && new Set(rows.map((r) => r.studentId)).size === 1
      ? `Student: ${info.studentName} | ${info.matricNumber} | ${info.level}`
      : singleOffering
        ? `${info.courseCode} - ${info.courseTitle} | ${info.lecturer} | ${info.sessionName} ${info.semester}`
        : "Multiple course offerings - session and threshold are shown for each enrollment";
  const classesHeld =
    finalizedClasses ??
    [...new Map(rows.map((r) => [r.assignmentId, r.held])).values()].reduce(
      (sum, held) => sum + held,
      0,
    );
  const summary = `${new Set(rows.map((r) => r.studentId)).size} students | ${classesHeld} classes held | Weighted average: ${totals.percentage ?? "N/A"}% | ${rows.filter((r) => r.status === "Below Threshold").length} below-threshold enrollments`;
  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "KADPOLY Attendance Management System";
    const sheet = workbook.addWorksheet("Attendance");
    const logoId = workbook.addImage({
      buffer: logo as never,
      extension: "jpeg",
    });
    sheet.addImage(logoId, {
      tl: { col: 9, row: 0 },
      ext: { width: 55, height: 55 },
    });
    sheet.addRow(["Kaduna Polytechnic"]);
    sheet.addRow(["Department of Computer Science"]);
    sheet.addRow([
      `${kind.toUpperCase()} ATTENDANCE REPORT — ${generated} WAT`,
    ]);
    sheet.addRow([reportContext]);
    sheet.addRow([summary]);
    sheet.addRow(headers);
    values.forEach((row) => sheet.addRow(row));
    sheet.getRow(6).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(6).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF132C44" },
    };
    sheet.columns.forEach(
      (c, i) => (c.width = [7, 27, 28, 45, 16, 10, 12, 16, 23, 12][i]),
    );
    sheet.views = [{ state: "frozen", ySplit: 6 }];
    sheet.autoFilter = { from: "A6", to: `J${Math.max(6, sheet.rowCount)}` };
    sheet.pageSetup = {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
    };
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }
  const pdf = await PDFDocument.create(),
    font = await pdf.embedFont(StandardFonts.Helvetica),
    bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pdfLogo = await pdf.embedJpg(logo);
  let page = pdf.addPage([841.89, 595.28]),
    y = 550;
  const clean = (value: unknown) => String(value).replace(/[^\x20-\x7E]/g, "-");
  const text = (value: unknown, x: number, size = 9, strong = false) =>
    page.drawText(clean(value), {
      x,
      y,
      size,
      font: strong ? bold : font,
      color: rgb(0.08, 0.15, 0.22),
    });
  function heading() {
    page.drawImage(pdfLogo, { x: 755, y: 510, width: 45, height: 45 });
    y = 550;
    text("KADUNA POLYTECHNIC", 32, 18, true);
    y -= 22;
    text("Department of Computer Science", 32, 11);
    y -= 20;
    text(
      `${kind.toUpperCase()} ATTENDANCE REPORT | Generated ${generated} WAT`,
      32,
      10,
      true,
    );
    y -= 18;
    text(reportContext.slice(0, 145), 32, 9);
    y -= 24;
    [
      "#",
      "Matriculation number",
      "Student name",
      "Course",
      "Session",
      "Held",
      "Attended",
      "%",
      "Status",
      "Min %",
    ].forEach((h, i) =>
      text(h, [32, 54, 180, 350, 413, 480, 515, 560, 600, 745][i], 8, true),
    );
    y -= 18;
  }
  heading();
  rows.forEach((r, i) => {
    if (y < 66) {
      page = pdf.addPage([841.89, 595.28]);
      heading();
    }
    const cells = [
      i + 1,
      r.matricNumber,
      r.studentName.slice(0, 28),
      r.courseCode,
      r.sessionName,
      r.held,
      r.attended,
      r.percentage === null ? "N/A" : r.percentage,
      r.status,
      r.threshold,
    ];
    cells.forEach((c, j) =>
      text(c, [32, 54, 180, 350, 413, 480, 515, 560, 600, 745][j], 8),
    );
    y -= 18;
  });
  if (y < 80) {
    page = pdf.addPage([841.89, 595.28]);
    y = 550;
  }
  y -= 12;
  text(summary.slice(0, 155), 32, 8);
  y -= 18;
  text(
    "Attendance status supports academic review; it does not determine examination eligibility.",
    32,
    8,
  );
  pdf
    .getPages()
    .forEach((p, i) =>
      p.drawText(
        `Page ${i + 1} of ${pdf.getPageCount()} | Confidential academic record`,
        { x: 32, y: 25, size: 8, font },
      ),
    );
  return Buffer.from(await pdf.save());
}
