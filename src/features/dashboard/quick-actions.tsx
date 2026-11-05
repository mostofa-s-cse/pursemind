"use client";

import Link from "next/link";
import { useT } from "next-i18next/client";
import { ArrowDownLeftIcon, ArrowLeftRightIcon, ArrowUpRightIcon } from "lucide-react";
import { useTransactionForm } from "@/features/transactions/transaction-form";

/** Three big thumb-sized shortcuts for the things people do every day. Shown on phones, where the header button is hidden. */
export function QuickActions() {
  const { t } = useT("finance");
  const { openCreate } = useTransactionForm();
  const item = "panel-surface flex flex-1 flex-col items-center gap-2 rounded-2xl border px-2 py-3 text-xs font-medium transition-transform active:scale-[0.97]";
  const chip = "grid size-10 place-items-center rounded-full [&_svg]:size-5";
  return (
    <nav aria-label={t("dashboard.quick.title")} className="flex gap-3">
      <button type="button" className={item} onClick={() => openCreate({ type: "income" })}>
        <span className={`${chip} bg-income/14 text-income`}><ArrowDownLeftIcon aria-hidden="true" /></span>
        {t("dashboard.quick.income")}
      </button>
      <button type="button" className={item} onClick={() => openCreate({ type: "expense" })}>
        <span className={`${chip} bg-expense/14 text-expense`}><ArrowUpRightIcon aria-hidden="true" /></span>
        {t("dashboard.quick.expense")}
      </button>
      <Link href="/transfers" className={item}>
        <span className={`${chip} bg-chart-3/15 text-chart-3`}><ArrowLeftRightIcon aria-hidden="true" /></span>
        {t("dashboard.quick.transfer")}
      </Link>
    </nav>
  );
}
