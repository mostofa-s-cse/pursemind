import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangleIcon, ChevronLeftIcon, ChevronRightIcon, PencilIcon, PiggyBankIcon, Trash2Icon } from "lucide-react";
import { getT } from "@/i18n/server";
import { IconChip } from "@/components/icon";
import { Amount } from "@/components/shared/amount";
import { BudgetBar } from "@/components/shared/budget-bar";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { deleteBudget } from "@/features/budgets/actions";
import { BudgetFormButton, CopyBudgetsButton } from "@/features/budgets/budget-form";
import { getBudgetUsage } from "@/lib/data/budgets";
import { categoryLabel, listCategories } from "@/lib/data/categories";
import { formatMonth, monthStart, shiftMonth } from "@/lib/dates";
import { formatPercent, sumMoney } from "@/lib/money";
import { budgetsSearchSchema, parseSearch } from "@/lib/schemas/search";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.budgets") };
}

export default async function BudgetsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { month: raw } = parseSearch(budgetsSearchSchema, await searchParams);
  const month = monthStart(raw ? `${raw}-01` : undefined);
  const { t, lng } = await getT("finance");
  const [usage, categories] = await Promise.all([getBudgetUsage(month), listCategories()]);

  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const total = sumMoney(usage.map((u) => u.budget.amount));
  const spent = sumMoney(usage.map((u) => u.spent));
  const alerts = usage.filter((u) => u.status !== "ok");
  const budgeted = new Set(usage.map((u) => u.budget.category_id));
  const available = categories.filter((c) => !budgeted.has(c.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("budgets.title")}
        description={t("budgets.subtitle")}
        actions={
          <>
            <CopyBudgetsButton fromMonth={prev} toMonth={month} />
            <BudgetFormButton categories={available} month={month} locale={lng} />
          </>
        }
      />

      <nav aria-label={t("budgets.month")} className="flex items-center justify-between rounded-2xl border bg-card px-2 py-1.5">
        <Link href={`/budgets?month=${prev.slice(0, 7)}`} aria-label={formatMonth(prev, lng)} className="grid size-10 place-items-center rounded-xl hover:bg-muted">
          <ChevronLeftIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
        </Link>
        <p className="font-medium" aria-live="polite">{formatMonth(month, lng)}</p>
        <Link href={`/budgets?month=${next.slice(0, 7)}`} aria-label={formatMonth(next, lng)} className="grid size-10 place-items-center rounded-xl hover:bg-muted">
          <ChevronRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </nav>

      {alerts.length > 0 && (
        // One grouped box instead of a stack of banners: several over-budget categories stay readable on a phone.
        <ul
          className={`divide-y rounded-2xl border ${alerts.some((u) => u.status === "exceeded") ? "divide-expense/15 border-expense/30 bg-expense/5" : "divide-warning/20 border-warning/40 bg-warning/5"}`}
          aria-label={t("budgets.alerts")}
        >
          {alerts.map((u) => (
            <li key={u.budget.id} role="status" className="flex items-start gap-3 px-4 py-2.5 text-sm">
              <AlertTriangleIcon className={`mt-0.5 size-4 shrink-0 ${u.status === "exceeded" ? "text-expense" : "text-warning"}`} aria-hidden="true" />
              <span>
                <strong>{categoryLabel(u.category, lng)}</strong>:{" "}
                {u.status === "exceeded"
                  ? t("budgets.alertExceeded", { over: "" })
                  : t("budgets.alertWarning", { percent: formatPercent(u.percent, lng) })}{" "}
                {u.status === "exceeded" && <Amount value={Math.abs(u.remaining)} locale={lng} tone="expense" />}
              </span>
            </li>
          ))}
        </ul>
      )}

      {usage.length === 0 ? (
        <EmptyState
          icon={<PiggyBankIcon />}
          title={t("budgets.empty")}
          description={t("budgets.emptyHint")}
          action={<BudgetFormButton categories={available} month={month} locale={lng} />}
        />
      ) : (
        <>
          <div className="grid gap-3 @xl/main:grid-cols-3 sm:gap-4">
            {[
              [t("budgets.budget"), total, "neutral"],
              [t("budgets.spent"), spent, "expense"],
              [t("budgets.remaining"), total - spent, total - spent < 0 ? "expense" : "income"],
            ].map(([label, value, tone]) => (
              <div key={String(label)} className="rounded-2xl border bg-card p-4">
                <p className="text-sm text-muted-foreground">{label as string}</p>
                <p className="mt-1.5 text-xl font-semibold">
                  <Amount value={value as number} locale={lng} tone={tone as "neutral"} className="font-semibold" />
                </p>
              </div>
            ))}
          </div>

          <ul className="grid gap-4 @2xl/main:grid-cols-2">
            {usage.map((u) => (
              <li key={u.budget.id} className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {u.category && <IconChip name={u.category.icon} color={u.category.color} />}
                    <div className="min-w-0">
                      <p className="truncate font-medium">{categoryLabel(u.category, lng)}</p>
                      <p className="text-xs text-muted-foreground">{t(`budgets.status.${u.status}`)}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <BudgetFormButton
                      categories={categories}
                      month={month}
                      locale={lng}
                      variant="ghost"
                      editing={{ categoryId: u.budget.category_id, amount: Number(u.budget.amount) }}
                    >
                      <PencilIcon aria-label={t("budgets.edit")} />
                    </BudgetFormButton>
                    <ConfirmButton
                      label={t("budgets.delete")}
                      action={deleteBudget.bind(null, u.budget.id)}
                      variant="ghost"
                      size="icon-sm"
                      iconOnly
                    >
                      <Trash2Icon aria-hidden="true" />
                    </ConfirmButton>
                  </div>
                </div>

                <div>
                  <BudgetBar percent={u.percent} status={u.status} label={categoryLabel(u.category, lng)} />
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="num">{formatPercent(u.percent, lng)}</span>
                    <span>
                      {u.remaining >= 0 ? t("budgets.left") : t("budgets.over")}:{" "}
                      <Amount value={Math.abs(u.remaining)} locale={lng} tone={u.remaining < 0 ? "expense" : "neutral"} />
                    </span>
                  </div>
                </div>

                <p className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    {t("budgets.spent")}: <Amount value={u.spent} locale={lng} className="font-normal text-foreground" />
                  </span>
                  <span className="text-muted-foreground">
                    {t("budgets.budget")}: <Amount value={u.budget.amount} locale={lng} className="font-normal text-foreground" />
                  </span>
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
