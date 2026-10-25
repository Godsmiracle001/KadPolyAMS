import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName, PDFDict } from "pdf-lib";
import ExcelJS from "exceljs";
import { exportReport } from "../lib/reports";

describe("Supplied institutional logo in exports", () => {
  it("embeds the supplied image in a valid PDF", async () => {
    const bytes = await exportReport([], "pdf", "course", 0);
    const doc = await PDFDocument.load(bytes);
    const images = doc
      .getPages()[0]
      .node.Resources()
      ?.lookup(PDFName.of("XObject"), PDFDict);
    expect(images?.keys().length).toBeGreaterThan(0);
  });
  it("embeds the supplied JPEG in the Excel report", async () => {
    const bytes = await exportReport([], "xlsx", "course", 0);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(bytes as never);
    expect(workbook.worksheets[0].getImages()).toHaveLength(1);
    expect(workbook.getImage(0).extension).toBe("jpeg");
  });
});
