import Link from "next/link";
import { AlertTriangleIcon, PiggyBankIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { BudgetBar } from "@/components/shared/budget-bar";
import { Amount } from "@/components/shared/amount";
import { Button } from "@/components/ui/button";
import { categoryLabel } from "@/lib/data/categories";
import { statusFor, type BudgetUsage } from "@/lib/data/budgets";
import { formatPercent, percentOf } from "@/lib/money";
import { Panel } from "./stat-card";

export async function BudgetCard({
  usage,
  total,
  spent,
  remaining,
}: {
  usage: BudgetUsage[];
  total: number;
  spent: number;
  remaining: number;
}) {
  const { t, lng } = await getT("finance");
  const percent = percentOf(spent, total);
  const status = statusFor(percent);

  return (
    <Panel
      title={t("dashboard.monthlyBudget")}
      className="panel-surface h-full"
      action={
        <Link href="/budgets" className="text-sm font-medium text-primary hover:underline">
          {t("dashboard.manage")}
        </Link>
      }
    >
      {usage.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl bg-muted/50 p-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
            <PiggyBankIcon className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{t("dashboard.noBudget")}</p>
            <p className="line-clamp-2 text-xs text-muted-foreground">{t("budgets.emptyHint")}</p>
          </div>
          <Button size="sm" nativeButton={false} render={<Link href="/budgets" />}>
            {t("dashboard.setBudget")}
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm text-muted-foreground">{t("budgets.remaining")}</p>
              <p className="num text-sm text-muted-foreground">
                {formatPercent(percent, lng)} {t("budgets.used")}
              </p>
            </div>
            <p className="mt-1 text-2xl font-semibold">
              <Amount value={remaining} locale={lng} tone={remaining < 0 ? "expense" : "neutral"} />
            </p>
            <BudgetBar className="mt-3" percent={percent} status={status} label={t("dashboard.monthlyBudget")} />
            <p className="mt-2 flex justify-between text-xs text-muted-foreground">
              <span>
                {t("budgets.spent")}: <Amount value={spent} locale={lng} />
              </span>
              <span>
                {t("budgets.budget")}: <Amount value={total} locale={lng} />
              </span>
            </p>
          </div>

          <ul className="space-y-3">
            {usage.slice(0, 3).map((u) => (
              <li key={u.budget.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-1.5 truncate">
                    {u.status !== "ok" && (
                      <AlertTriangleIcon
                        className={u.status === "exceeded" ? "size-3.5 shrink-0 text-expense" : "size-3.5 shrink-0 text-warning"}
                        aria-label={t(`budgets.status.${u.status}`)}
                      />
                    )}
                    <span className="truncate">{categoryLabel(u.category, lng)}</span>
                  </span>
                  <span className="num shrink-0 text-xs text-muted-foreground">{formatPercent(u.percent, lng)}</span>
                </div>
                <BudgetBar percent={u.percent} status={u.status} label={categoryLabel(u.category, lng)} className="h-1.5" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}
