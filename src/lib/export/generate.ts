import type { ExportRow } from "@/lib/data/report-data";
import { UNCATEGORISED } from "@/lib/data/report-data-rows";
import { APP_NAME } from "@/lib/brand";
import { fromPaisa, toPaisa } from "@/lib/money";

export type ExportFormat = "csv" | "xlsx" | "pdf";
export type GeneratedFile = { buffer: Buffer; contentType: string; ext: ExportFormat };

const csvCell = (v: string | number) => {
  const s = String(v);
  // Neutralise spreadsheet formula injection from user-entered text.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof v === "string" ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const COLUMNS: { key: Exclude<keyof ExportRow, "splits">; label: string }[] = [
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

export type ExportMeta = {
  /** Shown as "Prepared for" (the account's full name, when there is one). */
  owner?: string;
  generatedAt?: Date;
};

export const REPORT_TITLE = "Transactions report";

/** "PurseMind-Transactions-Report_2025-11-01_to_2026-10-30.pdf": product, report name and period, no spaces. */
export const exportFilename = (format: ExportFormat, range: { from: string; to: string }) =>
  `${APP_NAME}-${REPORT_TITLE.replace(/\s+/g, "-").replace(/(^|-)(\w)/g, (_, a, b) => a + b.toUpperCase())}_${range.from}_to_${range.to}.${format}`;

// ---- numbers and text shared by the three formats -----------------------------------------------------------------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-10-30" becomes "30 Oct 2026" (no locale lookups: the same text on every machine). */
export const prettyDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export type Summary = {
  income: number;
  expense: number;
  net: number;
  count: number;
  /** Expense by category, biggest first; categories beyond the top ones are folded into "Other". */
  categories: { name: string; amount: number; share: number }[];
};

export function summarize(rows: ExportRow[], topCategories = 8): Summary {
  let income = 0;
  let expense = 0;
  const byCat = new Map<string, number>();
  for (const r of rows) {
    const paisa = toPaisa(r.amount);
    if (r.type === "income") income += paisa;
    else if (r.type === "expense") {
      expense += paisa;
      for (const part of r.splits?.length ? r.splits : [{ category: r.category || UNCATEGORISED, amount: r.amount }]) {
        byCat.set(part.category, (byCat.get(part.category) ?? 0) + toPaisa(part.amount));
      }
    }
  }
  const sorted = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, topCategories);
  const rest = sorted.slice(topCategories).reduce((a, [, v]) => a + v, 0);
  if (rest > 0) top.push(["Other", rest]);
  return {
    income: fromPaisa(income),
    expense: fromPaisa(expense),
    net: fromPaisa(income - expense),
    count: rows.length,
    categories: top.map(([name, v]) => ({ name, amount: fromPaisa(v), share: expense > 0 ? v / expense : 0 })),
  };
}

const BRAND = { dark: "FF0B5D45", main: "FF0F7A5A", soft: "FFE7F4EE", income: "FF0A7C4F", expense: "FFC0364B", muted: "FF6B7280", zebra: "FFF6F8F7", line: "FFD9E2DE" };
const rgb = (argb: string): [number, number, number] => [parseInt(argb.slice(2, 4), 16), parseInt(argb.slice(4, 6), 16), parseInt(argb.slice(6, 8), 16)];

/** Pure file generation: rows in, bytes out. Used by the background export job. */
export async function generateExport(format: ExportFormat, rows: ExportRow[], range: { from: string; to: string }, meta: ExportMeta = {}): Promise<GeneratedFile> {
  if (format === "csv") return { buffer: Buffer.from(toCsv(rows), "utf8"), contentType: "text/csv", ext: "csv" };
  const summary = summarize(rows);
  const generatedAt = meta.generatedAt ?? new Date();
  const period = `${prettyDate(range.from)} to ${prettyDate(range.to)}`;
  const stamp = `${prettyDate(generatedAt.toISOString().slice(0, 10))}`;

  if (format === "xlsx") return { buffer: await buildXlsx(rows, summary, { period, stamp, owner: meta.owner }), contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ext: "xlsx" };
  return { buffer: await buildPdf(rows, summary, { period, stamp, owner: meta.owner }), contentType: "application/pdf", ext: "pdf" };
}

type Header = { period: string; stamp: string; owner?: string };

async function buildXlsx(rows: ExportRow[], summary: Summary, h: Header): Promise<Buffer> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = APP_NAME;
  wb.created = new Date();

  const solid = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } });
  const thin = { style: "thin" as const, color: { argb: BRAND.line } };

  // ---- Summary sheet ----
  const sum = wb.addWorksheet("Summary", { views: [{ showGridLines: false }] });
  sum.columns = [{ width: 30 }, { width: 20 }, { width: 14 }, { width: 4 }];
  sum.mergeCells("A1:C1");
  Object.assign(sum.getCell("A1"), { value: `${APP_NAME}  |  ${REPORT_TITLE}`, fill: solid(BRAND.dark), font: { bold: true, size: 16, color: { argb: "FFFFFFFF" } }, alignment: { vertical: "middle", indent: 1 } });
  sum.getRow(1).height = 34;
  const info: [string, string][] = [["Period", h.period], ...(h.owner ? [["Prepared for", h.owner] as [string, string]] : []), ["Generated", h.stamp]];
  info.forEach(([k, v], i) => {
    const r = sum.getRow(3 + i);
    r.getCell(1).value = k;
    r.getCell(1).font = { color: { argb: BRAND.muted } };
    r.getCell(2).value = v;
    r.getCell(2).font = { bold: true };
  });
  let at = 3 + info.length + 1;
  const kpis: [string, number, string][] = [
    ["Income (BDT)", summary.income, BRAND.income],
    ["Expenses (BDT)", summary.expense, BRAND.expense],
    ["Net (BDT)", summary.net, summary.net >= 0 ? BRAND.income : BRAND.expense],
  ];
  for (const [label, value, color] of kpis) {
    const r = sum.getRow(at++);
    r.height = 22;
    r.getCell(1).value = label;
    r.getCell(1).fill = solid(BRAND.soft);
    r.getCell(1).font = { bold: true };
    r.getCell(2).value = value;
    r.getCell(2).numFmt = "#,##0.00";
    r.getCell(2).fill = solid(BRAND.soft);
    r.getCell(2).font = { bold: true, size: 12, color: { argb: color } };
    r.getCell(1).alignment = r.getCell(2).alignment = { vertical: "middle", indent: 1 };
  }
  const countRow = sum.getRow(at++);
  countRow.getCell(1).value = "Transactions";
  countRow.getCell(1).fill = solid(BRAND.soft);
  countRow.getCell(1).font = { bold: true };
  countRow.getCell(2).value = summary.count;
  countRow.getCell(2).fill = solid(BRAND.soft);
  countRow.getCell(2).font = { bold: true };
  countRow.getCell(1).alignment = countRow.getCell(2).alignment = { vertical: "middle", indent: 1 };

  if (summary.categories.length) {
    at += 1;
    const head = sum.getRow(at++);
    ["Spending by category", "Amount (BDT)", "Share"].forEach((t, i) => {
      const c = head.getCell(i + 1);
      c.value = t;
      c.fill = solid(BRAND.main);
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.alignment = { horizontal: i === 0 ? "left" : "right", indent: i === 0 ? 1 : 0 };
    });
    summary.categories.forEach((c, i) => {
      const r = sum.getRow(at++);
      r.getCell(1).value = c.name;
      r.getCell(2).value = c.amount;
      r.getCell(2).numFmt = "#,##0.00";
      r.getCell(3).value = c.share;
      r.getCell(3).numFmt = "0.0%";
      for (let k = 1; k <= 3; k++) {
        const cell = r.getCell(k);
        if (i % 2) cell.fill = solid(BRAND.zebra);
        cell.border = { bottom: thin };
      }
      r.getCell(1).alignment = { indent: 1 };
    });
  }

  // ---- Transactions sheet ----
  const ws = wb.addWorksheet("Transactions");
  const widths: Record<string, number> = { date: 14, type: 12, account: 20, category: 20, description: 34, amount: 16, signed: 22, notes: 34 };
  ws.columns = COLUMNS.map((c) => ({ header: c.label, key: c.key, width: widths[c.key] ?? 16 }));
  const header = ws.getRow(1);
  header.height = 24;
  header.eachCell((cell) => {
    cell.fill = solid(BRAND.main);
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.alignment = { vertical: "middle", horizontal: ["amount", "signed"].includes(String(cell.col)) ? "right" : "left" };
  });
  ws.getColumn("amount").alignment = { horizontal: "right" };
  ws.getColumn("signed").alignment = { horizontal: "right" };
  rows.forEach((r, i) => {
    const row = ws.addRow({ ...r, date: new Date(`${r.date}T00:00:00Z`), type: cap(r.type) });
    row.getCell("date").numFmt = "dd mmm yyyy";
    row.getCell("amount").numFmt = "#,##0.00";
    row.getCell("signed").numFmt = "#,##0.00;[Red]-#,##0.00";
    const color = r.type === "income" ? BRAND.income : r.type === "expense" ? BRAND.expense : undefined;
    if (color) {
      row.getCell("amount").font = { color: { argb: color }, bold: true };
      row.getCell("type").font = { color: { argb: color } };
    }
    row.eachCell((cell) => {
      if (i % 2) cell.fill = solid(BRAND.zebra);
      cell.border = { bottom: thin };
    });
  });
  const last = rows.length + 1;
  if (rows.length) {
    const totals = ws.addRow({ date: "Totals", type: "", account: "", category: "", description: "", amount: "", signed: "", notes: "" });
    totals.getCell("signed").value = { formula: `SUM(G2:G${last})`, result: summary.net };
    totals.getCell("signed").numFmt = "#,##0.00;[Red]-#,##0.00";
    totals.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { bold: true };
      cell.fill = solid(BRAND.soft);
      cell.border = { top: { style: "medium", color: { argb: BRAND.main } } };
    });
    ws.autoFilter = { from: "A1", to: { row: last, column: COLUMNS.length } };
  }
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:1", paperSize: 9 };
  ws.headerFooter = { oddFooter: `&L${APP_NAME} - ${REPORT_TITLE}&RPage &P of &N` };
  sum.pageSetup = { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };

  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** jsPDF's built-in fonts cover Latin text only; anything else would print as garbage, so it becomes "?" and the report says so. */
const LATIN = /[^ -~ -ÿ–—‘’“”•…]/g;

async function buildPdf(rows: ExportRow[], summary: Summary, h: Header): Promise<Buffer> {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 14;
  let replaced = false;
  const latin = (t: string) => {
    const out = t.replace(LATIN, "?");
    if (out !== t) replaced = true;
    return out;
  };
  const fill = (argb: string) => doc.setFillColor(...rgb(argb));
  const ink = (argb: string) => doc.setTextColor(...rgb(argb));
  const stroke = (argb: string) => doc.setDrawColor(...rgb(argb));

  // ---- header band with the brand mark ----
  fill(BRAND.dark);
  doc.rect(0, 0, W, 34, "F");
  fill(BRAND.main);
  doc.circle(W - 8, -2, 26, "F"); // soft shape in the corner
  fill("FFFFFFFF");
  doc.roundedRect(M, 8, 17, 17, 4, 4, "F");
  fill(BRAND.main); // a simple wallet: body, flap, clasp
  doc.roundedRect(M + 3, 12.5, 11, 8, 1.8, 1.8, "F");
  fill("FFFFFFFF");
  doc.roundedRect(M + 9, 15, 4.2, 3, 1.2, 1.2, "F");
  ink("FFFFFFFF");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.text(APP_NAME, M + 22, 16.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Manage your money with intelligence.", M + 22, 22);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(REPORT_TITLE, W - M, 15, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(h.period, W - M, 21, { align: "right" });

  // ---- who and when ----
  ink(BRAND.muted);
  doc.setFontSize(9);
  doc.text([h.owner ? `Prepared for ${latin(h.owner)}` : null, `Generated ${h.stamp}`].filter(Boolean).join("   |   "), M, 42);

  // ---- summary cards ----
  const cards: [string, string, string][] = [
    ["Income", `BDT ${money(summary.income)}`, BRAND.income],
    ["Expenses", `BDT ${money(summary.expense)}`, BRAND.expense],
    ["Net", `${summary.net < 0 ? "-" : ""}BDT ${money(Math.abs(summary.net))}`, summary.net >= 0 ? BRAND.income : BRAND.expense],
    ["Transactions", String(summary.count), BRAND.dark],
  ];
  const gap = 4;
  const cw = (W - 2 * M - gap * 3) / 4;
  cards.forEach(([label, value, color], i) => {
    const x = M + i * (cw + gap);
    fill(BRAND.soft);
    stroke(BRAND.line);
    doc.roundedRect(x, 47, cw, 20, 3, 3, "FD");
    ink(BRAND.muted);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text(label, x + 4, 54);
    ink(color);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(value.length > 16 ? 9.5 : 11.5);
    doc.text(value, x + 4, 62);
  });

  // ---- spending by category as bars ----
  let y = 76;
  if (summary.categories.length) {
    ink(BRAND.dark);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Where the money went", M, y);
    y += 5;
    const top = summary.categories.slice(0, 6);
    const barX = M + 46;
    const barW = W - 2 * M - 46 - 48;
    for (const c of top) {
      ink("FF1F2937");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text(latin(c.name).slice(0, 26), M, y + 3.4);
      fill(BRAND.zebra);
      doc.roundedRect(barX, y, barW, 4.2, 2, 2, "F");
      fill(BRAND.main);
      // Bars are drawn relative to the biggest category so differences are easy to see; the percentage is the true share.
      if (c.share > 0) doc.roundedRect(barX, y, Math.max(barW * (c.share / top[0].share), 2.4), 4.2, 2, 2, "F");
      ink("FF1F2937");
      doc.text(`BDT ${money(c.amount)}`, W - M - 14, y + 3.4, { align: "right" });
      ink(BRAND.muted);
      doc.text(`${(c.share * 100).toFixed(1)}%`, W - M, y + 3.4, { align: "right" });
      y += 7;
    }
    y += 4;
  }

  // ---- transactions table ----
  ink(BRAND.dark);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Transactions", M, y);
  if (rows.length === 0) {
    ink(BRAND.muted);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("There are no transactions in this period.", M, y + 8);
  } else {
    autoTable(doc, {
      startY: y + 3,
      margin: { left: M, right: M, top: 20, bottom: 18 },
      head: [["Date", "Description", "Category", "Account", "Type", "Amount (BDT)"]],
      body: rows.map((r) => [prettyDate(r.date), latin(r.description.slice(0, 70)), latin(r.category), latin(r.account), cap(r.type), money(r.amount)]),
      styles: { font: "helvetica", fontSize: 8, cellPadding: { top: 2.2, bottom: 2.2, left: 2, right: 2 }, lineColor: rgb(BRAND.line), lineWidth: 0, textColor: [31, 41, 55] },
      headStyles: { fillColor: rgb(BRAND.main), textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: rgb(BRAND.zebra) },
      columnStyles: { 0: { cellWidth: 22 }, 4: { cellWidth: 18 }, 5: { halign: "right", cellWidth: 30, fontStyle: "bold" } },
      didParseCell: (d) => {
        if (d.section === "head" && d.column.index === 5) d.cell.styles.halign = "right";
        if (d.section !== "body") return;
        const t = rows[d.row.index]?.type;
        if (d.column.index === 5 || d.column.index === 4) d.cell.styles.textColor = rgb(t === "income" ? BRAND.income : t === "expense" ? BRAND.expense : BRAND.muted);
      },
    });
  }

  // ---- footer and running header on every page ----
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    if (p > 1) {
      fill(BRAND.dark);
      doc.rect(0, 0, W, 11, "F");
      ink("FFFFFFFF");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text(APP_NAME, M, 7.2);
      doc.setFont("helvetica", "normal");
      doc.text(`${REPORT_TITLE}  |  ${h.period}`, W - M, 7.2, { align: "right" });
    }
    stroke(BRAND.line);
    doc.line(M, H - 13, W - M, H - 13);
    ink(BRAND.muted);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`${APP_NAME}  |  ${REPORT_TITLE}`, M, H - 8);
    doc.text(`Page ${p} of ${pages}`, W - M, H - 8, { align: "right" });
    if (replaced && p === pages) doc.text("Some text uses characters this PDF cannot show (shown as ?). Use the Excel or CSV export for the original text.", M, H - 4);
  }
  doc.setProperties({ title: `${APP_NAME} ${REPORT_TITLE}`, subject: h.period, author: APP_NAME, creator: APP_NAME });
  return Buffer.from(doc.output("arraybuffer"));
}
