import type { ExportRow } from "@/lib/data/report-data";
import { APP_NAME } from "@/lib/brand";

export type ExportFormat = "csv" | "xlsx" | "pdf";
export type GeneratedFile = { buffer: Buffer; contentType: string; ext: ExportFormat };

const csvCell = (v: string | number) => {
  const s = String(v);
  // Neutralise spreadsheet formula injection from user-entered text.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof v === "string" ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const COLUMNS: { key: keyof ExportRow; label: string }[] = [
  { key: "date", label: "Date" },
  { key: "type", label: "Type" },
  { key: "account", label: "Account" },
  { key: "category", label: "Category" },
  { key: "description", label: "Description" },
  { key: "amount", label: "Amount (BDT)" },
  { key: "signed", label: "Effect on balance (BDT)" },
  { key: "notes", label: "Notes" },
];

export function toCsv(rows: ExportRow[]): string {
  // UTF-8 BOM so Excel opens Bangla text correctly.
  return "﻿" + [COLUMNS.map((c) => c.label).join(","), ...rows.map((r) => COLUMNS.map((c) => csvCell(r[c.key])).join(","))].join("\r\n");
}

/** Pure file generation: rows in, bytes out. Used by the background export job. */
export async function generateExport(format: ExportFormat, rows: ExportRow[], range: { from: string; to: string }): Promise<GeneratedFile> {
  if (format === "csv") return { buffer: Buffer.from(toCsv(rows), "utf8"), contentType: "text/csv", ext: "csv" };

  if (format === "xlsx") {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Transactions");
    ws.columns = COLUMNS.map((c) => ({ header: c.label, key: c.key, width: c.key === "description" || c.key === "notes" ? 32 : 16 }));
    ws.getRow(1).font = { bold: true };
    ws.views = [{ state: "frozen", ySplit: 1 }];
    for (const r of rows) ws.addRow(r);
    ws.getColumn("amount").numFmt = "#,##0.00";
    ws.getColumn("signed").numFmt = "#,##0.00";
    return {
      buffer: Buffer.from(await wb.xlsx.writeBuffer()),
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ext: "xlsx",
    };
  }

  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ orientation: "landscape" });
  const cents = (type: string) => rows.filter((r) => r.type === type).reduce((a, r) => a + Math.round(r.amount * 100), 0) / 100;
  const income = cents("income");
  const expense = cents("expense");
  doc.setFontSize(16);
  doc.text(`${APP_NAME} - Transactions report`, 14, 16);
  doc.setFontSize(10);
  doc.text(`${range.from} to ${range.to}   |   Income: ${income.toFixed(2)}   Expenses: ${expense.toFixed(2)}   Net: ${(income - expense).toFixed(2)} (BDT)`, 14, 23);
  autoTable(doc, {
    startY: 28,
    head: [["Date", "Type", "Account", "Category", "Description", "Amount"]],
    body: rows.map((r) => [r.date, r.type, r.account, r.category, r.description.slice(0, 60), r.amount.toFixed(2)]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [22, 120, 90] },
    columnStyles: { 5: { halign: "right" } },
  });
  return { buffer: Buffer.from(doc.output("arraybuffer")), contentType: "application/pdf", ext: "pdf" };
}
