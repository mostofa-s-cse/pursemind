import { Children } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowDownLeftIcon, ArrowUpRightIcon, PiggyBankIcon, ScaleIcon, ReceiptTextIcon } from "lucide-react";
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
import { BazaarDashboard } from "@/features/dashboard/bazaar-dashboard";
import { parseSkin, SKIN_COOKIE } from "@/lib/skin";
import { DebtsCard } from "@/features/dashboard/debts-card";
import { DeltaBadge } from "@/features/dashboard/delta-badge";
import { InsightsStrip } from "@/features/dashboard/insights-strip";
import { KpiCard } from "@/features/dashboard/kpi-card";
import { KpiRow } from "@/features/dashboard/kpi-row";
import { QuickActions } from "@/features/dashboard/quick-actions";
import { SpendHeatmap } from "@/features/dashboard/spend-heatmap";
import { UpcomingCard } from "@/features/dashboard/upcoming-card";
import { PaceCard } from "@/features/dashboard/pace-card";
import { SetupCard } from "@/features/dashboard/setup-card";
import { WeekdayCard } from "@/features/dashboard/weekday-card";
import { greetingKey, weekdayAverages } from "@/lib/data/dashboard-insights";
import { cn } from "@/lib/utils";
import { DashboardCustomize } from "@/features/dashboard/customize";
import { parseHidden, type WidgetId } from "@/features/dashboard/widgets";
import { Panel } from "@/features/dashboard/stat-card";
import { listCategories, categoryLabel } from "@/lib/data/categories";
import { getDashboard } from "@/lib/data/dashboard";
import { getProfile } from "@/lib/data/session";
import { APP_TZ, formatDate, formatMonthShort, resolveRange } from "@/lib/dates";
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
      return { name: c ? categoryLabel(c, lng) : t("transactions.uncategorized"), value: r.total, color: c?.color ?? "#64748b", delta: data.categoryDeltas.get(r.categoryId) ?? null };
    });
    const rest = data.expenseByCategory.slice(5).reduce((a, r) => a + r.total, 0);
    return rest > 0 ? [...top, { name: tc("actions.more"), value: rest, color: "#94a3b8" }] : top;
  })();

  const bucketLabel = (iso: string) =>
    data.bucket === "month" ? formatMonthShort(iso, lng) : formatDate(iso, lng, "short");
  const flow = data.flow.map((p) => ({ label: bucketLabel(p.bucket), income: p.income, expense: p.expense }));
  const trend = data.trend.map((p) => ({ label: formatMonthShort(p.bucket, lng), value: p.expense }));
  // A trend line needs a shape: with fewer than three non-zero points it would just be a flat line with one spike.
  const shaped = (xs: number[]) => (xs.filter((v) => v !== 0).length >= 3 ? xs : undefined);
  const flowSeries = {
    income: shaped(data.flow.map((p) => p.income)),
    expense: shaped(data.flow.map((p) => p.expense)),
    net: shaped(data.flow.map((p) => p.income - p.expense)),
  };
  const firstName = (profile?.full_name ?? "").split(" ")[0];
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: APP_TZ }).format(new Date()));
  const greeting = { morning: "dashboard.greetingMorning", afternoon: "dashboard.greetingAfternoon", evening: "dashboard.greetingEvening", night: "dashboard.greeting" }[greetingKey(hour)];
  const hasAnyData = data.accounts.length > 0;
  const hidden = parseHidden(profile?.dashboard_widgets);
  const show = (id: WidgetId) => !hidden.includes(id);

  // Sunrise Bazaar skin: the design's own dashboard layout, filled with the same data.
  if (hasAnyData && parseSkin((await cookies()).get(SKIN_COOKIE)?.value) === "bazaar") {
    return (
      <BazaarDashboard
        data={data}
        categories={categories}
        greeting={firstName ? t(greeting, { name: firstName }) : tc("nav.dashboard")}
        userName={profile?.full_name ?? ""}
      />
    );
  }

  const trendPanel = (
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
  );
  // Widgets that share a column: the column is left out entirely when both are hidden.
  const upcomingAndBudget = [
    show("upcoming") && <UpcomingCard key="upcoming" items={data.upcoming} />,
    show("budget") && <BudgetCard key="budget" usage={data.budgets} total={data.budgetTotal} spent={data.budgetSpent} remaining={data.budgetRemaining} />,
  ].filter(Boolean);
  const goalsAndDebts = [show("goals") && <GoalsCard key="goals" goals={data.goals} />, show("debts") && <DebtsCard key="debts" debts={data.debts} />].filter(Boolean);

  return (
    <div className="space-y-6">
      <PageHeader
        titleClassName="max-md:sr-only"
        title={firstName ? t(greeting, { name: firstName }) : tc("nav.dashboard")}
        description={`${formatDate(range.from, lng)} – ${formatDate(range.to, lng)}`}
        actions={
          <div className="flex items-center gap-2">
            {hasAnyData && <DashboardCustomize hidden={hidden} />}
            <AddTransactionButton className="sm:hidden" />
          </div>
        }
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
          <Row cols={SPLIT}>
            <HeroCard
              total={data.totalBalance}
              netWorth={data.netWorth}
              balance30={data.balance30}
              allocation={data.allocation}
              bank={data.bankBalance}
              wallets={data.walletBalance}
              cash={data.cashBalance}
              savings={data.savingsAccountsBalance}
              accounts={data.accounts}
            />
            {show("health") && (
              <div className="hidden @4xl/main:block">
                <HealthCard score={data.healthScore} factors={data.factors} />
              </div>
            )}
          </Row>

          {show("quick") && (
            <div className="@4xl/main:hidden">
              <QuickActions />
            </div>
          )}

          {show("setup") && <SetupCard steps={data.setup.steps} done={data.setup.done} total={data.setup.total} />}

          {/* Headline numbers: swipe on phones, a row of four on desktop. */}
          {show("kpis") && (
            <KpiRow cols={4}>
              <KpiCard
                className="fade-up"
                label={t("dashboard.income")}
                tone="income"
                icon={<ArrowDownLeftIcon />}
                value={<Amount value={data.income} locale={lng} tone="income" className="font-semibold" />}
                badge={<DeltaBadge change={data.compare.income} goodWhen="up" locale={lng} />}
                footnote={data.compare.income !== null ? t("dashboard.vsPrevious") : undefined}
                spark={flowSeries.income}
              />
              <KpiCard
                className="fade-up"
                label={t("dashboard.expenses")}
                tone="expense"
                icon={<ArrowUpRightIcon />}
                value={<Amount value={data.expense} locale={lng} tone="expense" className="font-semibold" />}
                badge={<DeltaBadge change={data.compare.expense} goodWhen="down" locale={lng} />}
                footnote={data.compare.expense !== null ? t("dashboard.vsPrevious") : undefined}
                spark={flowSeries.expense}
              />
              <KpiCard
                className="fade-up"
                label={t("dashboard.net")}
                tone="neutral"
                icon={<ScaleIcon />}
                value={<Amount value={data.net} locale={lng} tone="auto" className="font-semibold" signed={false} />}
                badge={<DeltaBadge change={data.compare.net} goodWhen="up" locale={lng} />}
                footnote={data.compare.net !== null ? t("dashboard.vsPrevious") : t("dashboard.netHint")}
                spark={flowSeries.net}
              />
              <KpiCard
                className="fade-up"
                label={t("dashboard.totalSavings")}
                tone="gold"
                icon={<PiggyBankIcon />}
                value={<Amount value={data.totalSavings} locale={lng} className="font-semibold" />}
                footnote={t("dashboard.savingsHint")}
              />
            </KpiRow>
          )}

          {show("insights") && (
            <InsightsStrip
              savingsRate={data.insights.savingsRate}
              avgDailySpend={data.insights.avgDailySpend}
              topDay={data.insights.topDay}
              forecast={data.forecast}
            />
          )}

          <Row cols={SPLIT}>
            {show("cashflow") && (
              <Panel title={t("dashboard.cashflow")} className="flex flex-col">
                <CashflowBars
                  fill
                  data={flow}
                  locale={lng}
                  labels={{ income: tc("kind.income"), expense: tc("kind.expense"), period: t("dashboard.period") }}
                  tableCaption={t("dashboard.cashflow")}
                />
              </Panel>
            )}
            {upcomingAndBudget.length > 0 && <div className="grid gap-4">{upcomingAndBudget}</div>}
          </Row>

          <Row cols={HALF}>
            {show("categories") && (
              <Panel title={t("dashboard.expenseCategories")} className="flex flex-col">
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
            )}
            {show("pace") && (data.pace ? <PaceCard series={data.pace.series} change={data.pace.change} /> : trendPanel)}
          </Row>

          <Row cols={SPLIT}>
            {show("recent") && (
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
            )}
            {goalsAndDebts.length > 0 && <div className="grid gap-4">{goalsAndDebts}</div>}
          </Row>

          <Row cols={HALF}>
            {show("heatmap") && <SpendHeatmap weeks={data.heatmap} total={data.heatmap.flat().reduce((a, c) => a + c.value, 0)} />}
            {show("weekday") && <WeekdayCard averages={weekdayAverages(data.heatmap)} />}
          </Row>

          {/* With the pace chart in the row above, the six-month trend gets a row of its own. */}
          {show("pace") && data.pace && trend.length > 1 && trendPanel}

          {show("health") && (
            <div className="@4xl/main:hidden">
              <HealthCard score={data.healthScore} factors={data.factors} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

const SPLIT = "@4xl/main:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]";
const HALF = "@4xl/main:grid-cols-2";

/** A row of widgets: side by side when two or more are shown, full width when only one is left, nothing when none. */
function Row({ cols, children }: { cols: string; children: React.ReactNode }) {
  const items = Children.toArray(children);
  if (items.length === 0) return null;
  return <div className={cn("grid grid-cols-1 gap-4", items.length > 1 && cols)}>{items}</div>;
}
