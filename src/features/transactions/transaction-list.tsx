"use client";

import { useState } from "react";
import { useT } from "next-i18next/client";
import { ChevronDownIcon, PaperclipIcon } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Amount } from "@/components/shared/amount";
import { formatDate } from "@/lib/dates";
import { formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { TransactionWithRefs } from "@/types/domain";
import { categoryLabel, primaryCategory, SplitChip, toneOf, TransactionDetailsDialog, TxIcon } from "./transaction-details";

type DayGroup = { date: string; rows: TransactionWithRefs[]; net: number };

/** Signed effect on money: expense and outflow negative, income positive. Transfers between own accounts are left out of the total. */
const signed = (tx: TransactionWithRefs) => (tx.type === "transfer" ? 0 : (toneOf(tx) === "expense" ? -1 : 1) * Math.abs(Number(tx.amount ?? 0)));

/** Neighbouring rows of the same day become one group, so any sort order is kept. */
function groupByDay(rows: TransactionWithRefs[]): DayGroup[] {
  const out: DayGroup[] = [];
  for (const tx of rows) {
    const last = out[out.length - 1];
    if (last && last.date === tx.transaction_date) {
      last.rows.push(tx);
      last.net += signed(tx);
    } else out.push({ date: tx.transaction_date, rows: [tx], net: signed(tx) });
  }
  return out;
}

export function TransactionList({ rows, locale }: { rows: TransactionWithRefs[]; locale: string }) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const [selected, setSelected] = useState<TransactionWithRefs | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (d: string) => setOpen((s) => { const n = new Set(s); if (!n.delete(d)) n.add(d); return n; });
  const groups = groupByDay(rows);
  const count = (n: number) => t("transactions.dayEntries", { count: n, formatted: formatNumber(n, locale, 0) });
  const categoryName = (tx: TransactionWithRefs) => categoryLabel(primaryCategory(tx), locale);

  const mobileRow = (tx: TransactionWithRefs, nested = false) => {
    const cat = categoryName(tx);
    return (
      <li key={tx.id}>
        <button
          type="button"
          onClick={() => setSelected(tx)}
          className={cn(
            "flex w-full items-center gap-3 px-3 py-3 text-start transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 sm:px-4",
            nested && "bg-muted/30 ps-6 sm:ps-8",
          )}
        >
          <TxIcon tx={tx} />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 truncate text-sm font-medium">
              <span className="truncate">{tx.description || cat || t("transactions.untitled")}</span>
              {tx.receipt_url && <PaperclipIcon className="size-3.5 shrink-0 text-muted-foreground" aria-label={t("transactions.receiptAttached")} />}
              <SplitChip tx={tx} />
            </p>
            <p className="truncate text-xs text-muted-foreground">{[cat ?? tc(`kind.${tx.type}`), tx.account?.name].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="text-end">
            <Amount value={tx.amount} locale={locale} tone={toneOf(tx)} signed className="text-sm" />
            {!nested && <p className="text-xs text-muted-foreground">{formatDate(tx.transaction_date, locale, "short")}</p>}
          </div>
        </button>
      </li>
    );
  };

  const tableRow = (tx: TransactionWithRefs, nested = false) => {
    const cat = categoryName(tx);
    return (
      <TableRow
        key={tx.id}
        tabIndex={0}
        onClick={() => setSelected(tx)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSelected(tx))}
        className={cn("cursor-pointer outline-none focus-visible:bg-muted/50", nested && "bg-muted/30")}
      >
        <TableCell className="ps-4 whitespace-nowrap text-muted-foreground">{nested ? "" : formatDate(tx.transaction_date, locale, "short")}</TableCell>
        <TableCell className="max-w-0 w-[40%]">
          <span className={cn("flex items-center gap-3", nested && "ps-6")}>
            <TxIcon tx={tx} size="size-8" />
            <span className="truncate font-medium">{tx.description || cat || t("transactions.untitled")}</span>
            {tx.receipt_url && <PaperclipIcon className="size-3.5 shrink-0 text-muted-foreground" aria-label={t("transactions.receiptAttached")} />}
          </span>
        </TableCell>
        <TableCell className="text-muted-foreground">
          <span className="flex items-center gap-1.5">
            {cat ?? tc(`kind.${tx.type}`)}
            <SplitChip tx={tx} />
          </span>
        </TableCell>
        <TableCell className="text-muted-foreground">{tx.account?.name ?? "—"}</TableCell>
        <TableCell className="pe-4 text-end">
          <Amount value={tx.amount} locale={locale} tone={toneOf(tx)} signed className="text-sm font-semibold" />
        </TableCell>
      </TableRow>
    );
  };

  /** Spend per category for the day (expenses; income categories when the day has no expense), biggest first, top 3 plus a "+N" chip. */
  const chips = (g: DayGroup) => {
    const pick = (tone: "expense" | "income") => {
      const m = new Map<string, number>();
      for (const tx of g.rows) {
        if (tx.type === "transfer" || tx.type === "adjustment" || toneOf(tx) !== tone) continue;
        const k = categoryName(tx) ?? tc(`kind.${tx.type}`);
        m.set(k, (m.get(k) ?? 0) + Math.abs(Number(tx.amount ?? 0)));
      }
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    const list = pick("expense").length ? pick("expense") : pick("income");
    const shown = list.slice(0, 3);
    const more = list.length - shown.length;
    return (
      <span className="mt-1.5 flex flex-wrap gap-1.5">
        {shown.map(([name, v]) => (
          <span key={name} className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {name} <Amount value={v} locale={locale} hideIcon className="text-xs font-semibold text-foreground" />
          </span>
        ))}
        {more > 0 && <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">+{formatNumber(more, locale, 0)}</span>}
      </span>
    );
  };

  const netAmount = (g: DayGroup, className: string) => (
    <Amount value={Math.abs(g.net)} locale={locale} tone={g.net < 0 ? "expense" : g.net > 0 ? "income" : "neutral"} signed className={className} />
  );

  return (
    <>
      {/* Phones and narrow content: tappable cards. A day with several entries is one expandable card with the total. */}
      <ul className="divide-y rounded-2xl border bg-card @3xl/main:hidden">
        {groups.map((g) => {
          if (g.rows.length === 1) return mobileRow(g.rows[0]);
          const expanded = open.has(g.date);
          return (
            <li key={g.date}>
              <button
                type="button"
                onClick={() => toggle(g.date)}
                aria-expanded={expanded}
                className="flex w-full items-start gap-3 px-3 py-3 text-start transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 sm:px-4"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                  <ChevronDownIcon className={cn("size-[1.1rem] transition-transform", expanded && "rotate-180")} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {formatDate(g.date, locale, "short")} · {count(g.rows.length)}
                  </p>
                  {chips(g)}
                </div>
                <div className="text-end">
                  {netAmount(g, "text-sm font-semibold")}
                  <p className="text-xs text-muted-foreground">{t("transactions.dayTotal")}</p>
                </div>
              </button>
              {expanded && <ul className="divide-y border-t">{g.rows.map((tx) => mobileRow(tx, true))}</ul>}
            </li>
          );
        })}
      </ul>

      {/* Wide content: shadcn data table. Clicking a row opens the same details dialog. */}
      <div className="hidden overflow-hidden rounded-2xl border bg-card @3xl/main:block">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-28 ps-4">{t("transactions.date")}</TableHead>
              <TableHead>{t("transactions.description")}</TableHead>
              <TableHead>{t("transactions.category")}</TableHead>
              <TableHead>{t("transactions.account")}</TableHead>
              <TableHead className="pe-4 text-end">{t("transactions.amount")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map((g) => {
              if (g.rows.length === 1) return tableRow(g.rows[0]);
              const expanded = open.has(g.date);
              return [
                <TableRow
                  key={g.date}
                  tabIndex={0}
                  aria-expanded={expanded}
                  onClick={() => toggle(g.date)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), toggle(g.date))}
                  className="cursor-pointer outline-none focus-visible:bg-muted/50"
                >
                  <TableCell className="ps-4 whitespace-nowrap text-muted-foreground">{formatDate(g.date, locale, "short")}</TableCell>
                  <TableCell colSpan={3}>
                    <span className="flex items-start gap-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                        <ChevronDownIcon className={cn("size-4 transition-transform", expanded && "rotate-180")} aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="font-medium">{count(g.rows.length)}</span>
                        {chips(g)}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className="pe-4 text-end">{netAmount(g, "text-sm font-semibold")}</TableCell>
                </TableRow>,
                ...(expanded ? g.rows.map((tx) => tableRow(tx, true)) : []),
              ];
            })}
          </TableBody>
        </Table>
      </div>

      <TransactionDetailsDialog tx={selected} locale={locale} onClose={() => setSelected(null)} />
    </>
  );
}
