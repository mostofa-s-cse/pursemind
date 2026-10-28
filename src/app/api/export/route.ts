import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getExportRows, type ExportRow } from "@/lib/data/report-data";
import { today } from "@/lib/dates";
import { audit } from "@/lib/security/audit";
import { exportQuerySchema } from "@/lib/schemas/api";
import { rateLimit, tooManyRequests } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

const csvCell = (v: string | number) => {
  const s = String(v);
  // Neutralise spreadsheet formula injection from user-entered text.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof v === "string" ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const COLUMNS: { key: keyof ExportRow; label: string }[] = [
  { key: "date", label: "Date" },
  { key: "type", label: "Type" },
  { key: "account", label: "Account" },
  { key: "category", label: "Category" },
  { key: "description", label: "Description" },
  { key: "amount", label: "Amount (BDT)" },
  { key: "signed", label: "Effect on balance (BDT)" },
  { key: "notes", label: "Notes" },
];

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  // Exports read a lot of rows, so they are throttled per user.
  const limited = await rateLimit("export", user.id);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const query = exportQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) return NextResponse.json({ error: "bad_request", issues: query.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  const { format } = query.data;
  const from = query.data.from ?? `${today().slice(0, 4)}-01-01`;
  const to = query.data.to ?? today();
  const rows = await getExportRows({ from, to });
  await audit("export", { format, rows: rows.length });
  const name = `hisabai-${from}_to_${to}`;

  if (format === "csv") {
    const body = [COLUMNS.map((c) => c.label).join(","), ...rows.map((r) => COLUMNS.map((c) => csvCell(r[c.key])).join(","))].join("\r\n");
    return new NextResponse("﻿" + body, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"`, "Cache-Control": "private, no-store" },
    });
  }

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
    const buf = await wb.xlsx.writeBuffer();
    return new NextResponse(buf as ArrayBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${name}.xlsx"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  if (format === "pdf") {
    const { jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;
    const doc = new jsPDF({ orientation: "landscape" });
    const income = rows.filter((r) => r.type === "income").reduce((a, r) => a + Math.round(r.amount * 100), 0) / 100;
    const expense = rows.filter((r) => r.type === "expense").reduce((a, r) => a + Math.round(r.amount * 100), 0) / 100;
    doc.setFontSize(16);
    doc.text("Hisabai - Transactions report", 14, 16);
    doc.setFontSize(10);
    doc.text(`${from} to ${to}   |   Income: ${income.toFixed(2)}   Expenses: ${expense.toFixed(2)}   Net: ${(income - expense).toFixed(2)} (BDT)`, 14, 23);
    autoTable(doc, {
      startY: 28,
      head: [["Date", "Type", "Account", "Category", "Description", "Amount"]],
      body: rows.map((r) => [r.date, r.type, r.account, r.category, r.description.slice(0, 60), r.amount.toFixed(2)]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [22, 120, 90] },
      columnStyles: { 5: { halign: "right" } },
    });
    const buf = Buffer.from(doc.output("arraybuffer"));
    return new NextResponse(buf, {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}.pdf"`, "Cache-Control": "private, no-store" },
    });
  }

  return NextResponse.json({ error: "unsupported format" }, { status: 400 });
}
