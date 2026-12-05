import Link from "next/link";
import { HandCoinsIcon, HandHelpingIcon } from "lucide-react";
import { Amount } from "@/components/shared/amount";
import { getT } from "@/i18n/server";
import type { DebtSide, DebtSummary } from "@/lib/data/debts";
import { formatNumber } from "@/lib/money";
import { Panel } from "./stat-card";

/** What people owe the user and what the user owes, side by side, each leading to the debts page. */
export async function DebtsCard({ debts }: { debts: DebtSummary }) {
  const { t, lng } = await getT("finance");
  const note = (side: DebtSide) => {
    if (side.count === 0) return t("debts.noneOpen");
    const open = t("debts.peopleOpen", { count: side.count, formatted: formatNumber(side.count, lng, 0) });
    return side.overdue > 0 ? `${open} · ${t("debts.overdueCount", { count: side.overdue, formatted: formatNumber(side.overdue, lng, 0) })}` : open;
  };
  const cell = "press block rounded-2xl p-3.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  return (
    <Panel title={t("dashboard.debtsTitle")} className="h-full" action={<Link href="/debts" className="text-sm font-medium text-primary hover:underline">{t("dashboard.manage")}</Link>}>
      <div className="grid grid-cols-2 gap-3">
        <Link href="/debts" className={`${cell} bg-income/8 hover:bg-income/12`}>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><HandCoinsIcon className="icon-anim size-4 text-income" aria-hidden="true" />{t("debts.owedToMe")}</span>
          <span className="mt-2 block text-xl font-semibold"><Amount value={debts.owedToMe.amount} locale={lng} tone="income" className="font-semibold" /></span>
          <span className="mt-1 block text-xs text-muted-foreground">{note(debts.owedToMe)}</span>
        </Link>
        <Link href="/debts" className={`${cell} bg-expense/8 hover:bg-expense/12`}>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><HandHelpingIcon className="icon-anim size-4 text-expense" aria-hidden="true" />{t("debts.iOwe")}</span>
          <span className="mt-2 block text-xl font-semibold"><Amount value={debts.iOwe.amount} locale={lng} tone="expense" className="font-semibold" /></span>
          <span className="mt-1 block text-xs text-muted-foreground">{note(debts.iOwe)}</span>
        </Link>
      </div>
    </Panel>
  );
}
