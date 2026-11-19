"use client";

import { useState } from "react";
import { PaperclipIcon } from "lucide-react";
import { Amount } from "@/components/shared/amount";
import { formatDate } from "@/lib/dates";
import type { TransactionWithRefs } from "@/types/domain";
import { categoryLabel, primaryCategory, SplitChip, toneOf, TransactionDetailsDialog, TxIcon } from "./transaction-details";

export const transactionTone = toneOf;

/** Compact row used in lists on the dashboard, account pages and the calendar; tapping it opens the full details. */
export function TransactionRow({
  tx,
  locale,
  labels,
}: {
  tx: TransactionWithRefs;
  locale: string;
  labels: { transfer: string; adjustment: string; fallback: string };
}) {
  const [open, setOpen] = useState(false);
  const category = categoryLabel(primaryCategory(tx), locale);
  const sub = [category ?? (tx.type === "transfer" ? labels.transfer : tx.type === "adjustment" ? labels.adjustment : null), tx.account?.name]
    .filter(Boolean)
    .join(" · ");

  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-3 text-start transition-colors hover:bg-muted/50 focus-visible:bg-muted/50"
      >
        <TxIcon tx={tx} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-sm font-medium">
            <span className="truncate">{tx.description || category || labels.fallback}</span>
            {tx.receipt_url && <PaperclipIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />}
            <SplitChip tx={tx} />
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {sub} · {formatDate(tx.transaction_date, locale, "short")}
          </p>
        </div>
        <Amount value={tx.amount} locale={locale} tone={toneOf(tx)} signed className="text-sm" />
      </button>
      {/* Mounted on first tap only: a list can have many rows and most are never opened. */}
      {open && <TransactionDetailsDialog tx={tx} locale={locale} onClose={() => setOpen(false)} />}
    </li>
  );
}
