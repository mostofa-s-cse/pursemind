"use client";

import Link from "next/link";
import { useT } from "next-i18next/client";
import { ArrowDownLeftIcon, ArrowLeftRightIcon, ArrowUpRightIcon } from "lucide-react";
import { useTransactionForm } from "@/features/transactions/transaction-form";

/** Three round, tonal shortcuts with a label underneath (the way Apple Wallet shows its actions). Phones only. */
export function QuickActions() {
  const { t } = useT("finance");
  const { openCreate } = useTransactionForm();
  const item = "press flex flex-1 flex-col items-center gap-2 text-xs font-medium";
  const chip = "icon-anim grid size-16 place-items-center rounded-[1.4rem] border border-white/10 shadow-[0_1px_2px_oklch(0.2_0.03_258/0.08)] [&_svg]:size-6";
  return (
    <nav aria-label={t("dashboard.quick.title")} className="flex gap-3 px-2">
      <button type="button" className={item} onClick={() => openCreate({ type: "income" })}>
        <span className={`${chip} bg-income/16 text-income`}><ArrowDownLeftIcon aria-hidden="true" /></span>
        {t("dashboard.quick.income")}
      </button>
      <button type="button" className={item} onClick={() => openCreate({ type: "expense" })}>
        <span className={`${chip} bg-expense/16 text-expense`}><ArrowUpRightIcon aria-hidden="true" /></span>
        {t("dashboard.quick.expense")}
      </button>
      <Link href="/transfers" className={item}>
        <span className={`${chip} bg-chart-3/18 text-chart-3`}><ArrowLeftRightIcon aria-hidden="true" /></span>
        {t("dashboard.quick.transfer")}
      </Link>
    </nav>
  );
}
