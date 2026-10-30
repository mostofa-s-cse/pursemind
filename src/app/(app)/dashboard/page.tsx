import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownLeftIcon, ArrowUpRightIcon, HandCoinsIcon, HandHelpingIcon, PiggyBankIcon, ScaleIcon, ReceiptTextIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { Amount } from "@/components/shared/amount";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PeriodFilter } from "@/components/shared/period-filter";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { CategoryDonut, type DonutSlice } from "@/components/charts/category-donut";
import { TrendArea } from "@/components/charts/trend-area";
import { AddTransactionButton } from "@/features/transactions/add-button";
import { TransactionRow } from "@/features/transactions/transaction-row";
import { BudgetCard } from "@/features/dashboard/budget-card";
import { GoalsCard } from "@/features/dashboard/goals-card";
import { HealthCard } from "@/features/dashboard/health-card";
import { HeroCard } from "@/features/dashboard/hero-card";
import { Panel, StatCard } from "@/features/dashboard/stat-card";
import { listCategories, categoryLabel } from "@/lib/data/categories";
import { getDashboard } from "@/lib/data/dashboard";
import type { DebtSide } from "@/lib/data/debts";
import { getProfile } from "@/lib/data/session";
import { formatDate, formatMonthShort, resolveRange } from "@/lib/dates";
import { formatNumber } from "@/lib/money";
import { parseSearch, periodSearchSchema } from "@/lib/schemas/search";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.dashboard") };
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { period, from, to } = parseSearch(periodSearchSchema, await searchParams);
  const range = resolveRange(period, { from, to });

  const { t, lng } = await getT("finance");
  const { t: tc } = await getT("common");
  const [data, categories, profile] = await Promise.all([getDashboard(range), listCategories(), getProfile()]);

  const catById = new Map(categories.map((c) => [c.id, c]));
  const slices: DonutSlice[] = (() => {
    const top = data.expenseByCategory.slice(0, 5).map((r) => {
      const c = r.categoryId ? catById.get(r.categoryId) : undefined;
      return { name: c ? categoryLabel(c, lng) : t("transactions.uncategorized"), value: r.total, color: c?.color ?? "#64748b" };
    });
    const rest = data.expenseByCategory.slice(5).reduce((a, r) => a + r.total, 0);
    return rest > 0 ? [...top, { name: tc("actions.more"), value: rest, color: "#94a3b8" }] : top;
  })();

  // "3 open · 1 overdue", or a plain "nothing open" when there are none.
  const debtNote = (side: DebtSide) => {
    if (side.count === 0) return t("debts.noneOpen");
    const open = t("debts.openCount", { count: side.count, formatted: formatNumber(side.count, lng, 0) });
    return side.overdue > 0 ? `${open} · ${t("debts.overdueCount", { count: side.overdue, formatted: formatNumber(side.overdue, lng, 0) })}` : open;
  };

  const bucketLabel = (iso: string) =>
    data.bucket === "month" ? formatMonthShort(iso, lng) : formatDate(iso, lng, "short");
  const flow = data.flow.map((p) => ({ label: bucketLabel(p.bucket), income: p.income, expense: p.expense }));
  const trend = data.trend.map((p) => ({ label: formatMonthShort(p.bucket, lng), value: p.expense }));
  const firstName = (profile?.full_name ?? "").split(" ")[0];
  const hasAnyData = data.accounts.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={firstName ? t("dashboard.greeting", { name: firstName }) : tc("nav.dashboard")}
        description={`${formatDate(range.from, lng)} – ${formatDate(range.to, lng)}`}
        actions={<AddTransactionButton className="sm:hidden" />}
      />

      <PeriodFilter current={period} from={range.from} to={range.to} />

      {!hasAnyData ? (
        <EmptyState
          icon={<ReceiptTextIcon />}
          title={t("dashboard.welcomeTitle")}
          description={t("dashboard.welcomeBody")}
          action={
            <Link href="/accounts" className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              {t("accounts.add")}
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <HeroCard
              total={data.totalBalance}
              bank={data.bankBalance}
              wallets={data.walletBalance}
              cash={data.cashBalance}
              savings={data.savingsAccountsBalance}
              accounts={data.accounts}
            />
            <HealthCard score={data.healthScore} factors={data.factors} />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 @4xl/main:grid-cols-4">
            <StatCard label={t("dashboard.income")} tone="income" icon={<ArrowDownLeftIcon />}>
              <Amount value={data.income} locale={lng} tone="income" className="font-semibold" />
            </StatCard>
            <StatCard label={t("dashboard.expenses")} tone="expense" icon={<ArrowUpRightIcon />}>
              <Amount value={data.expense} locale={lng} tone="expense" className="font-semibold" />
            </StatCard>
            <StatCard label={t("dashboard.net")} icon={<ScaleIcon />} footnote={t("dashboard.netHint")}>
              <Amount value={data.net} locale={lng} tone="auto" className="font-semibold" signed={false} />
            </StatCard>
            <StatCard label={t("dashboard.totalSavings")} tone="gold" icon={<PiggyBankIcon />} footnote={t("dashboard.savingsHint")}>
              <Amount value={data.totalSavings} locale={lng} className="font-semibold" />
            </StatCard>
          </div>

          <div className="grid grid-cols-1 gap-3 @xl/main:grid-cols-2 sm:gap-4">
            <Link href="/debts" className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              <StatCard label={t("debts.owedToMe")} tone="income" icon={<HandCoinsIcon />} footnote={debtNote(data.debts.owedToMe)}>
                <Amount value={data.debts.owedToMe.amount} locale={lng} tone="income" className="font-semibold" />
              </StatCard>
            </Link>
            <Link href="/debts" className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              <StatCard label={t("debts.iOwe")} tone="expense" icon={<HandHelpingIcon />} footnote={debtNote(data.debts.iOwe)}>
                <Amount value={data.debts.iOwe.amount} locale={lng} tone="expense" className="font-semibold" />
              </StatCard>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Panel title={t("dashboard.cashflow")}>
              <CashflowBars
                data={flow}
                locale={lng}
                labels={{ income: tc("kind.income"), expense: tc("kind.expense"), period: t("dashboard.period") }}
                tableCaption={t("dashboard.cashflow")}
              />
            </Panel>
            <BudgetCard usage={data.budgets} total={data.budgetTotal} spent={data.budgetSpent} remaining={data.budgetRemaining} />
          </div>

          <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-2">
            <Panel title={t("dashboard.expenseCategories")}>
              {slices.length ? (
                <CategoryDonut
                  data={slices}
                  locale={lng}
                  centerLabel={tc("kind.expense")}
                  tableCaption={t("dashboard.expenseCategories")}
                  columns={[t("transactions.category"), t("transactions.amount")]}
                />
              ) : (
                <EmptyState className="border-0 py-8" title={t("dashboard.noExpenses")} />
              )}
            </Panel>
            <Panel title={t("dashboard.spendingTrend")}>
              <TrendArea
                data={trend}
                locale={lng}
                name={tc("kind.expense")}
                color="var(--chart-4)"
                tableCaption={t("dashboard.spendingTrend")}
                periodLabel={t("dashboard.period")}
              />
            </Panel>
          </div>

          <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Panel
              title={t("dashboard.recent")}
              action={
                <Link href="/transactions" className="text-sm font-medium text-primary hover:underline">
                  {tc("actions.viewAll")}
                </Link>
              }
            >
              {data.recent.length === 0 ? (
                <EmptyState className="border-0 py-8" icon={<ReceiptTextIcon />} title={t("transactions.empty")} description={t("transactions.emptyHint")} action={<AddTransactionButton />} />
              ) : (
                <ul className="divide-y">
                  {data.recent.map((tx) => (
                    <TransactionRow
                      key={tx.id}
                      tx={tx}
                      locale={lng}
                      labels={{ transfer: tc("kind.transfer"), adjustment: tc("kind.adjustment"), fallback: t("transactions.untitled") }}
                    />
                  ))}
                </ul>
              )}
            </Panel>
            <GoalsCard goals={data.goals} />
          </div>
        </>
      )}
    </div>
  );
}
