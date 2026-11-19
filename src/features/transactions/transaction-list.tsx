"use client";

import { useState } from "react";
import { useT } from "next-i18next/client";
import { PaperclipIcon } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Amount } from "@/components/shared/amount";
import { formatDate } from "@/lib/dates";
import type { TransactionWithRefs } from "@/types/domain";
import { categoryLabel, primaryCategory, SplitChip, toneOf, TransactionDetailsDialog, TxIcon } from "./transaction-details";

export function TransactionList({ rows, locale }: { rows: TransactionWithRefs[]; locale: string }) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const [selected, setSelected] = useState<TransactionWithRefs | null>(null);
  const categoryName = (tx: TransactionWithRefs) => categoryLabel(primaryCategory(tx), locale);

  return (
    <>
      {/* Phones and narrow content: tappable cards. */}
      <ul className="divide-y rounded-2xl border bg-card @3xl/main:hidden">
        {rows.map((tx) => {
          const cat = categoryName(tx);
          return (
            <li key={tx.id}>
              <button
                type="button"
                onClick={() => setSelected(tx)}
                className="flex w-full items-center gap-3 px-3 py-3 text-start transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 sm:px-4"
              >
                <TxIcon tx={tx} />

                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                    <span className="truncate">{tx.description || cat || t("transactions.untitled")}</span>
                    {tx.receipt_url && <PaperclipIcon className="size-3.5 shrink-0 text-muted-foreground" aria-label={t("transactions.receiptAttached")} />}
                    <SplitChip tx={tx} />
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[cat ?? tc(`kind.${tx.type}`), tx.account?.name].filter(Boolean).join(" · ")}
                  </p>
                </div>

                <div className="text-end">
                  <Amount value={tx.amount} locale={locale} tone={toneOf(tx)} signed className="text-sm" />
                  <p className="text-xs text-muted-foreground">{formatDate(tx.transaction_date, locale, "short")}</p>
                </div>
              </button>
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
            {rows.map((tx) => {
              const cat = categoryName(tx);
              return (
                <TableRow
                  key={tx.id}
                  tabIndex={0}
                  onClick={() => setSelected(tx)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSelected(tx))}
                  className="cursor-pointer outline-none focus-visible:bg-muted/50"
                >
                  <TableCell className="ps-4 whitespace-nowrap text-muted-foreground">{formatDate(tx.transaction_date, locale, "short")}</TableCell>
                  <TableCell className="max-w-0 w-[40%]">
                    <span className="flex items-center gap-3">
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
            })}
          </TableBody>
        </Table>
      </div>

      <TransactionDetailsDialog tx={selected} locale={locale} onClose={() => setSelected(null)} />
    </>
  );
}
