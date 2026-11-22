import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangleIcon, ChevronLeftIcon, ChevronRightIcon, ChartPieIcon, CircleAlertIcon, PencilIcon, PiggyBankIcon, ReceiptTextIcon, Trash2Icon, WalletMinimalIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { IconChip } from "@/components/icon";
import { Amount } from "@/components/shared/amount";
import { PrivateAmount } from "@/components/shared/private-amount";
import { BudgetBar } from "@/components/shared/budget-bar";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { deleteBudget } from "@/features/budgets/actions";
import { BudgetFormButton, CopyBudgetsButton } from "@/features/budgets/budget-form";
import { getBudgetUsage } from "@/lib/data/budgets";
import { categoryLabel, listCategories } from "@/lib/data/categories";
import { formatMonth, monthStart, shiftMonth } from "@/lib/dates";
import { formatMoney, formatPercent, sumMoney } from "@/lib/money";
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

      <nav aria-label={t("budgets.month")} className="flex items-center justify-between rounded-full border bg-card p-1.5 shadow-sm">
        <Link href={`/budgets?month=${prev.slice(0, 7)}`} aria-label={formatMonth(prev, lng)} className="grid size-10 place-items-center rounded-full bg-muted/70 transition-colors hover:bg-primary/15 hover:text-primary">
          <ChevronLeftIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
        </Link>
        <p className="font-display text-base font-bold tracking-tight sm:text-lg" aria-live="polite">{formatMonth(month, lng)}</p>
        <Link href={`/budgets?month=${next.slice(0, 7)}`} aria-label={formatMonth(next, lng)} className="grid size-10 place-items-center rounded-full bg-muted/70 transition-colors hover:bg-primary/15 hover:text-primary">
          <ChevronRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </nav>

      {alerts.length > 0 && (
        // One grouped box instead of a stack of banners: several over-budget categories stay readable on a phone.
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card" aria-label={t("budgets.alerts")}>
          {alerts.map((u) => {
            const bad = u.status === "exceeded";
            return (
              <li key={u.budget.id} role="status" className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className={`grid size-8 shrink-0 place-items-center rounded-full ${bad ? "bg-expense/15 text-expense" : "bg-warning/20 text-warning"}`}>
                  {bad ? <CircleAlertIcon className="size-4" aria-hidden="true" /> : <AlertTriangleIcon className="size-4" aria-hidden="true" />}
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="font-semibold">{categoryLabel(u.category, lng)}</strong>:{" "}
                  {bad ? t("budgets.alertExceeded", { over: "" }) : t("budgets.alertWarning", { percent: formatPercent(u.percent, lng) })}{" "}
                  {bad && <Amount value={Math.abs(u.remaining)} locale={lng} tone="expense" />}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {usage.length === 0 ? (
        <EmptyState
          icon={<ChartPieIcon />}
          title={t("budgets.empty")}
          description={t("budgets.emptyHint")}
          action={<BudgetFormButton categories={available} month={month} locale={lng} />}
        />
      ) : (
        <>
          <div className="grid gap-3 @xl/main:grid-cols-3 sm:gap-4">
            {[
              { key: "budget", label: t("budgets.budget"), value: total, Icon: PiggyBankIcon, from: "#4f6ff0", to: "#2c3fa8" },
              { key: "spent", label: t("budgets.spent"), value: spent, Icon: ReceiptTextIcon, from: "#f0a23d", to: "#b3591f" },
              total - spent < 0
                ? { key: "remaining", label: t("budgets.remaining"), value: total - spent, Icon: WalletMinimalIcon, from: "#f0624d", to: "#a62b4a" }
                : { key: "remaining", label: t("budgets.remaining"), value: total - spent, Icon: WalletMinimalIcon, from: "#1fb584", to: "#0b6b52" },
            ].map(({ key, label, value, Icon: Ic, from, to }) => (
              <div
                key={key}
                className="relative isolate overflow-hidden rounded-[1.4rem] p-4 text-white shadow-[0_12px_22px_-16px_var(--c)] sm:p-5"
                style={{ "--c": from, background: `radial-gradient(110% 90% at 100% 0%, color-mix(in oklch, ${from} 70%, white 16%) 0%, transparent 58%), linear-gradient(150deg, ${from}, ${to})` } as React.CSSProperties}
              >
                <span className="pointer-events-none absolute -end-10 -top-12 -z-10 size-32 rounded-full bg-white/12" aria-hidden="true" />
                <span className="pointer-events-none absolute -bottom-14 -start-8 -z-10 size-32 rounded-full bg-black/10" aria-hidden="true" />
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-white/85">{label}</p>
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/20 ring-1 ring-white/25">
                    <Ic className="size-[1.1rem]" aria-hidden="true" />
                  </span>
                </div>
                <p className="num font-display mt-4 text-[1.7rem] font-extrabold leading-none tracking-tight">
                  <PrivateAmount>{formatMoney(value, lng)}</PrivateAmount>
                </p>
              </div>
            ))}
          </div>

          <ul className="grid gap-4 @2xl/main:grid-cols-2">
            {usage.map((u) => {
              const tone = u.status === "exceeded" ? "text-expense" : u.status === "warning" ? "text-warning" : "text-primary";
              const pill = u.status === "exceeded" ? "bg-expense/12 text-expense" : u.status === "warning" ? "bg-warning/20 text-warning" : "bg-primary/12 text-primary";
              return (
                <li key={u.budget.id} className="card-lift space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {u.category && <IconChip name={u.category.icon} color={u.category.color} className="size-12 rounded-2xl [&_svg]:size-5" />}
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{categoryLabel(u.category, lng)}</p>
                        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[0.7rem] font-semibold ${pill}`}>{t(`budgets.status.${u.status}`)}</span>
                      </div>
                    </div>
                    <p className={`num font-display shrink-0 text-2xl font-extrabold ${tone}`}>{formatPercent(u.percent, lng)}</p>
                  </div>

                  <div>
                    <BudgetBar percent={u.percent} status={u.status} label={categoryLabel(u.category, lng)} className="h-2.5" />
                    <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        {t("budgets.spent")}: <Amount value={u.spent} locale={lng} className="text-xs font-semibold text-foreground" />
                      </span>
                      <span>
                        {t("budgets.budget")}: <Amount value={u.budget.amount} locale={lng} className="text-xs font-semibold text-foreground" />
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t pt-3">
                    <span className="text-sm text-muted-foreground">
                      {u.remaining >= 0 ? t("budgets.left") : t("budgets.over")}:{" "}
                      <Amount value={Math.abs(u.remaining)} locale={lng} tone={u.remaining < 0 ? "expense" : "neutral"} className="font-semibold" />
                    </span>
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
                        <Trash2Icon className="text-destructive" aria-hidden="true" />
                      </ConfirmButton>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
