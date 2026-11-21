"use client";

import { useState } from "react";
import { PrivateAmount } from "@/components/shared/private-amount";
import { Icon } from "@/components/icon";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { TransactionWithRefs } from "@/types/domain";
import { categoryLabel, primaryCategory, toneOf, TransactionDetailsDialog } from "@/features/transactions/transaction-details";

const stickerBg = (c: string) => `linear-gradient(145deg, color-mix(in oklab, ${c} 72%, white), ${c})`;

/** One "Recent transactions" row in the Sunrise Bazaar layout; activating it opens the full details like the normal row does. */
export function BazaarTxRow({ tx, locale, labels }: { tx: TransactionWithRefs; locale: string; labels: { transfer: string; adjustment: string; fallback: string } }) {
  const [open, setOpen] = useState(false);
  const cat = primaryCategory(tx);
  const catName = categoryLabel(cat, locale);
  const kind = tx.type === "transfer" ? labels.transfer : tx.type === "adjustment" ? labels.adjustment : null;
  const tone = toneOf(tx);
  const more = tx.splits.length - 1;
  const color = cat?.color ?? "#12A19A";
  const amount = formatMoney(tx.amount, locale);

  return (
    <>
      <li className="tr">
        {/* A real button stretched over the row opens the details; the row's own content sits above it and lets clicks through. */}
        <button type="button" className="tr-hit" aria-haspopup="dialog" aria-label={tx.description || catName || labels.fallback} onClick={() => setOpen(true)} />
        <span className="stk" style={{ background: stickerBg(color), color: "#fff" }}>
          <Icon name={cat?.icon ?? "tag"} className="ic" />
        </span>
        <div className="tr-m">
          <b>{tx.description || catName || labels.fallback}</b>
          <span>{formatDate(tx.transaction_date, locale, "short")}</span>
        </div>
        <div className="tr-c">
          <span className="chip c-neutral">
            {catName ?? kind ?? labels.fallback}
            {more > 0 ? ` +${more}` : ""}
          </span>
        </div>
        <div className="tr-a">{tx.account?.name}</div>
        <span className={`tr-v${tone === "income" ? " inc" : tx.type === "transfer" ? " neu" : ""}`}>
          <PrivateAmount>
            {tone === "income" ? "+" : tx.type === "transfer" ? "" : "−"}
            {amount}
          </PrivateAmount>
        </span>
      </li>
      {/* Outside the <li>: the dialog is a portal, but React still bubbles its clicks and keys to the parent element. */}
      {open && <TransactionDetailsDialog tx={tx} locale={locale} onClose={() => setOpen(false)} />}
    </>
  );
}
