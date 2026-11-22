import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/i18n/server";
import { Amount } from "@/components/shared/amount";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PeriodFilter } from "@/components/shared/period-filter";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { GradientStat } from "@/components/shared/gradient-stat";
import { PrivateAmount } from "@/components/shared/private-amount";
import { BrandLogo, isBrand } from "@/components/brand-logo";
import { Icon } from "@/components/icon";
import { CategoryDonut } from "@/components/charts/category-donut";
import { TrendArea } from "@/components/charts/trend-area";
import { Panel } from "@/features/dashboard/stat-card";
import { ExportMenu } from "@/features/reports/export-menu";
import { getAccountTotals, listAccounts } from "@/lib/data/accounts";
import { categoryLabel, listCategories } from "@/lib/data/categories";
import { getNetWorth, getSavingsReport } from "@/lib/data/report-data";
import { getCashflow, getCategoryTotals, getTransactionCount, sumCashflow, type Bucket, type CashflowPoint } from "@/lib/data/reports";
import { formatDate, formatMonthShort, monthEnd, monthStart, resolveRange, shiftDay, shiftMonth, today } from "@/lib/dates";
import { parseSearch, REPORT_VIEWS, reportsSearchSchema } from "@/lib/schemas/search";
import { formatMoney, formatNumber, formatPercent, percentOf, subMoney, sumMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ArrowDownLeftIcon, ArrowUpRightIcon, CalendarDaysIcon, CalendarRangeIcon, CalendarIcon, ChartPieIcon, LandmarkIcon, PiggyBankIcon, ScaleIcon, TrendingUpIcon, VaultIcon, WalletIcon, type LucideIcon } from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.reports") };
}

const VIEWS = REPORT_VIEWS;
type View = (typeof VIEWS)[number];

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = parseSearch(reportsSearchSchema, await searchParams);
  const view: View = sp.view;
  const { t, lng } = await getT("reports");
  const { t: tf } = await getT("finance");
  const { t: tc } = await getT("common");
  const now = today();

  const periodic = { daily: ["day", 30], weekly: ["week", 84], monthly: ["month", 365], yearly: ["month", 365 * 5] } as const;
  const isPeriodic = view in periodic;
  const customRange = resolveRange(sp.period, { from: sp.from, to: sp.to });
  const range = isPeriodic
    ? { from: view === "yearly" ? `${Number(now.slice(0, 4)) - 4}-01-01` : view === "monthly" ? monthStart(shiftMonth(now, -11)) : shiftDay(now, -(periodic[view as keyof typeof periodic][1] - 1)), to: now }
    : view === "networth" || view === "savings"
      ? { from: monthStart(shiftMonth(now, -11)), to: monthEnd(now) }
      : customRange;

  const TAB_ICON: Record<View, LucideIcon> = { daily: CalendarIcon, weekly: CalendarRangeIcon, monthly: CalendarDaysIcon, yearly: CalendarDaysIcon, categories: ChartPieIcon, accounts: WalletIcon, savings: VaultIcon, networth: TrendingUpIcon };
  const tabs = (
    <nav aria-label={t("title")} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
      {VIEWS.map((v) => (
        <Link
          key={v}
          href={`/reports?view=${v}`}
          aria-current={v === view ? "page" : undefined}
          className={cn(
            "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 text-[0.85rem] font-semibold leading-none transition-all active:scale-95",
            v === view
              ? "border-transparent bg-gradient-to-br from-[#1fb584] to-[#0b6b52] text-white shadow-[0_10px_20px_-12px_#1fb584]"
              : "border-foreground/10 bg-card text-muted-foreground hover:text-foreground dark:border-white/10",
          )}
        >
          {(() => { const I = TAB_ICON[v]; return <I className="size-4" aria-hidden="true" />; })()}
          {t(`views.${v}`)}
        </Link>
      ))}
    </nav>
  );

  let body: React.ReactNode = null;

  if (isPeriodic) {
    const [bucket] = periodic[view as keyof typeof periodic] as readonly [Bucket, number];
    let points: CashflowPoint[] = await getCashflow(range, bucket);
    if (view === "yearly") {
      const byYear = new Map<string, CashflowPoint>();
      for (const p of points) {
        const y = p.bucket.slice(0, 4);
        const cur = byYear.get(y) ?? { bucket: y, income: 0, expense: 0 };
        byYear.set(y, { bucket: y, income: sumMoney([cur.income, p.income]), expense: sumMoney([cur.expense, p.expense]) });
      }
      points = [...byYear.values()];
    }
    const label = (b: string) => (view === "yearly" ? formatNumber(Number(b), lng, 0).replace(/,/g, "") : view === "monthly" ? formatMonthShort(b, lng) : formatDate(b, lng, "short"));
    const totals = sumCashflow(points);
    body = (
      <>
        <div className="grid gap-3 @xl/main:grid-cols-3 sm:gap-4">
          <GradientStat label={tc("kind.income")} icon={ArrowDownLeftIcon} palette="green"><PrivateAmount>{formatMoney(totals.income, lng)}</PrivateAmount></GradientStat>
          <GradientStat label={tc("kind.expense")} icon={ArrowUpRightIcon} palette="red"><PrivateAmount>{formatMoney(totals.expense, lng)}</PrivateAmount></GradientStat>
          <GradientStat label={tf("dashboard.net")} icon={ScaleIcon} palette="blue"><PrivateAmount>{formatMoney(subMoney(totals.income, totals.expense), lng)}</PrivateAmount></GradientStat>
        </div>
        <Panel title={t(`views.${view}`)}>
          <CashflowBars data={points.map((p) => ({ label: label(p.bucket), income: p.income, expense: p.expense }))} locale={lng} labels={{ income: tc("kind.income"), expense: tc("kind.expense"), period: tf("dashboard.period") }} tableCaption={t(`views.${view}`)} />
        </Panel>
        <Panel title={t("breakdown")}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-start text-xs text-muted-foreground">
                  <th scope="col" className="py-2 pe-3 text-start font-medium">{tf("dashboard.period")}</th>
                  <th scope="col" className="px-3 py-2 text-end font-medium">{tc("kind.income")}</th>
                  <th scope="col" className="px-3 py-2 text-end font-medium">{tc("kind.expense")}</th>
                  <th scope="col" className="ps-3 py-2 text-end font-medium">{tf("dashboard.net")}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {[...points].reverse().map((p) => (
                  <tr key={p.bucket}>
                    <th scope="row" className="py-2.5 pe-3 text-start font-normal">{label(p.bucket)}</th>
                    <td className="px-3 py-2.5 text-end"><Amount value={p.income} locale={lng} tone="income" className="font-normal" /></td>
                    <td className="px-3 py-2.5 text-end"><Amount value={p.expense} locale={lng} tone="expense" className="font-normal" /></td>
                    <td className="ps-3 py-2.5 text-end"><Amount value={subMoney(p.income, p.expense)} locale={lng} tone="auto" /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2">
                  <th scope="row" className="py-3 pe-3 text-start font-semibold">{t("total")}</th>
                  <td className="px-3 py-3 text-end"><Amount value={totals.income} locale={lng} tone="income" /></td>
                  <td className="px-3 py-3 text-end"><Amount value={totals.expense} locale={lng} tone="expense" /></td>
                  <td className="ps-3 py-3 text-end"><Amount value={subMoney(totals.income, totals.expense)} locale={lng} tone="auto" /></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Panel>
      </>
    );
  } else if (view === "categories") {
    const [cats, expense, income, expenseCount, incomeCount] = await Promise.all([
      listCategories(),
      getCategoryTotals(range, "expense"),
      getCategoryTotals(range, "income"),
      getTransactionCount(range, "expense"),
      getTransactionCount(range, "income"),
    ]);
    const by = new Map(cats.map((c) => [c.id, c]));
    const section = (rows: typeof expense, kind: "expense" | "income", txCount: number) => {
      const total = sumMoney(rows.map((r) => r.total));
      const data = rows.map((r) => {
        const c = r.categoryId ? by.get(r.categoryId) : undefined;
        return { name: c ? categoryLabel(c, lng) : tf("transactions.uncategorized"), value: r.total, color: c?.color ?? "#64748b", count: r.count };
      });
      return (
        <Panel title={tc(`kind.${kind}`)} key={kind}>
          {data.length === 0 ? (
            <EmptyState className="border-0 py-8" title={t("noData")} />
          ) : (
            <div className="space-y-6">
              <CategoryDonut data={data.slice(0, 8)} locale={lng} centerLabel={tc(`kind.${kind}`)} tableCaption={tc(`kind.${kind}`)} columns={[tf("transactions.category"), tf("transactions.amount")]} />
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-xs text-muted-foreground">
                    <th scope="col" className="py-2 text-start font-medium">{tf("transactions.category")}</th>
                    <th scope="col" className="px-3 py-2 text-end font-medium">{t("count")}</th>
                    <th scope="col" className="px-3 py-2 text-end font-medium">%</th>
                    <th scope="col" className="py-2 text-end font-medium">{tf("transactions.amount")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.map((d) => (
                    <tr key={d.name}>
                      <th scope="row" className="py-3 text-start font-medium"><span className="flex items-center gap-2.5"><span className="size-3 shrink-0 rounded-full" style={{ background: d.color }} aria-hidden="true" />{d.name}</span></th>
                      <td className="num px-3 py-2.5 text-end text-muted-foreground">{formatNumber(d.count, lng, 0)}</td>
                      <td className="num px-3 py-2.5 text-end text-muted-foreground">
                        <span className="inline-flex items-center justify-end gap-2">
                          <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted sm:block" aria-hidden="true">
                            <span className="block h-full rounded-full" style={{ width: `${Math.min(percentOf(d.value, total), 100)}%`, background: d.color }} />
                          </span>
                          {formatPercent(percentOf(d.value, total), lng)}
                        </span>
                      </td>
                      <td className="py-2.5 text-end"><Amount value={d.value} locale={lng} /></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2">
                    <th scope="row" className="py-3 text-start font-semibold">{t("total")}</th>
                    <td className="num px-3 py-3 text-end font-semibold">{formatNumber(txCount, lng, 0)}</td>
                    <td className="num px-3 py-3 text-end text-muted-foreground">{formatPercent(100, lng)}</td>
                    <td className="py-3 text-end"><Amount value={total} locale={lng} tone={kind} /></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Panel>
      );
    };
    body = (<><PeriodFilter current={sp.period} from={range.from} to={range.to} /><div className="grid gap-4 @4xl/main:grid-cols-2">{section(expense, "expense", expenseCount)}{section(income, "income", incomeCount)}</div></>);
  } else if (view === "accounts") {
    const [accounts, totals] = await Promise.all([listAccounts({ includeInactive: true }), getAccountTotals(range.from, range.to)]);
    body = (
      <>
        <PeriodFilter current={sp.period} from={range.from} to={range.to} />
        <div className="grid gap-3 @xl/main:grid-cols-3 sm:gap-4">
          <GradientStat label={tf("accounts.currentBalance")} icon={WalletIcon} palette="blue"><PrivateAmount>{formatMoney(sumMoney(accounts.filter((a) => a.is_active).map((a) => a.current_balance)), lng)}</PrivateAmount></GradientStat>
          <GradientStat label={tc("kind.income")} icon={ArrowDownLeftIcon} palette="green"><PrivateAmount>{formatMoney(sumMoney(accounts.map((a) => totals[a.id]?.income ?? 0)), lng)}</PrivateAmount></GradientStat>
          <GradientStat label={tc("kind.expense")} icon={ArrowUpRightIcon} palette="red"><PrivateAmount>{formatMoney(sumMoney(accounts.map((a) => totals[a.id]?.expense ?? 0)), lng)}</PrivateAmount></GradientStat>
        </div>
        <Panel title={t("views.accounts")}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th scope="col" className="py-2 text-start font-medium">{tf("transactions.account")}</th>
                  <th scope="col" className="px-3 py-2 text-end font-medium">{tf("accounts.currentBalance")}</th>
                  <th scope="col" className="px-3 py-2 text-end font-medium">{tc("kind.income")}</th>
                  <th scope="col" className="px-3 py-2 text-end font-medium">{tc("kind.expense")}</th>
                  <th scope="col" className="py-2 text-end font-medium">{tf("dashboard.net")}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {accounts.map((a) => {
                  const x = totals[a.id] ?? { income: 0, expense: 0 };
                  return (
                    <tr key={a.id}>
                      <th scope="row" className="py-3 text-start font-medium">
                        <span className="flex items-center gap-2.5">
                          {isBrand(a.provider) ? (
                            <BrandLogo brand={a.provider} alt="" className="size-8" />
                          ) : (
                            <span className="grid size-8 shrink-0 place-items-center rounded-lg text-white" style={{ background: a.color }}><Icon name={a.icon} className="size-4" /></span>
                          )}
                          {a.name}{!a.is_active ? ` (${tf("accounts.archived")})` : ""}
                        </span>
                      </th>
                      <td className="px-3 py-2.5 text-end"><Amount value={a.current_balance} locale={lng} /></td>
                      <td className="px-3 py-2.5 text-end"><Amount value={x.income} locale={lng} tone="income" className="font-normal" /></td>
                      <td className="px-3 py-2.5 text-end"><Amount value={x.expense} locale={lng} tone="expense" className="font-normal" /></td>
                      <td className="py-2.5 text-end"><Amount value={subMoney(x.income, x.expense)} locale={lng} tone="auto" /></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                {(() => {
                  const sum = (f: (a: (typeof accounts)[number]) => number) => sumMoney(accounts.map(f));
                  const inc = sum((a) => totals[a.id]?.income ?? 0);
                  const exp = sum((a) => totals[a.id]?.expense ?? 0);
                  return (
                    <tr className="border-t-2">
                      <th scope="row" className="py-3 text-start font-semibold">{t("total")}</th>
                      <td className="px-3 py-3 text-end"><Amount value={sum((a) => a.current_balance)} locale={lng} /></td>
                      <td className="px-3 py-3 text-end"><Amount value={inc} locale={lng} tone="income" /></td>
                      <td className="px-3 py-3 text-end"><Amount value={exp} locale={lng} tone="expense" /></td>
                      <td className="py-3 text-end"><Amount value={subMoney(inc, exp)} locale={lng} tone="auto" /></td>
                    </tr>
                  );
                })()}
              </tfoot>
            </table>
          </div>
        </Panel>
      </>
    );
  } else if (view === "savings") {
    const [s, flow] = await Promise.all([getSavingsReport(), getCashflow({ from: monthStart(shiftMonth(now, -5)), to: monthEnd(now) }, "month")]);
    body = (
      <>
        <div className="grid gap-3 @xl/main:grid-cols-3 sm:gap-4">
          <GradientStat label={t("goalsSaved")} icon={PiggyBankIcon} palette="gold"><PrivateAmount>{formatMoney(s.goalsTotal, lng)}</PrivateAmount></GradientStat>
          <GradientStat label={t("savingsAccounts")} icon={LandmarkIcon} palette="green"><PrivateAmount>{formatMoney(s.savingsAccountsTotal, lng)}</PrivateAmount></GradientStat>
          <GradientStat label={t("goalsTarget")} icon={ScaleIcon} palette="blue"><PrivateAmount>{formatMoney(s.targetTotal, lng)}</PrivateAmount></GradientStat>
        </div>
        <Panel title={t("savedPerMonth")}>
          <TrendArea data={flow.map((p) => ({ label: formatMonthShort(p.bucket, lng), value: subMoney(p.income, p.expense) }))} locale={lng} name={t("savedPerMonth")} color="var(--chart-2)" tableCaption={t("savedPerMonth")} periodLabel={tf("dashboard.period")} />
        </Panel>
        <Panel title={tf("goals.title")}>
          {s.goals.length === 0 ? (
            <EmptyState className="border-0 py-6" title={tf("goals.empty")} />
          ) : (
            <ul className="space-y-4">
              {s.goals.map((g) => (
                <li key={g.id}>
                  <div className="flex items-baseline justify-between text-sm"><span className="font-semibold">{g.name}</span><span className="num font-display font-bold" style={{ color: g.color }}>{formatPercent(g.percent, lng)}</span></div>
                  <div role="progressbar" aria-label={g.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(g.percent)} className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted"><div className="bar-grow h-full rounded-full" style={{ width: `${Math.min(g.percent, 100)}%`, background: `linear-gradient(90deg, ${g.color}, color-mix(in oklch, ${g.color} 70%, white))` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </>
    );
  } else {
    const nw = await getNetWorth();
    body = (
      <>
        <div className="grid gap-3 @xl/main:grid-cols-3 sm:gap-4">
          <GradientStat label={t("assets")} icon={WalletIcon} palette="green"><PrivateAmount>{formatMoney(nw.assets, lng)}</PrivateAmount></GradientStat>
          <GradientStat label={t("liabilities")} icon={LandmarkIcon} palette="red"><PrivateAmount>{formatMoney(nw.iOwe, lng)}</PrivateAmount></GradientStat>
          <GradientStat label={t("netWorth")} icon={ScaleIcon} palette="blue"><PrivateAmount>{formatMoney(nw.netWorth, lng)}</PrivateAmount></GradientStat>
        </div>
        <Panel title={t("netWorthTrend")}>
          <TrendArea data={nw.trend.map((p) => ({ label: formatMonthShort(p.monthEnd, lng), value: p.balance }))} locale={lng} name={t("netWorth")} tableCaption={t("netWorthTrend")} periodLabel={tf("dashboard.period")} />
          <p className="mt-2 text-xs text-muted-foreground">{t("trendNote")}</p>
        </Panel>
        <Panel title={t("assetBreakdown")}>
          <ul className="divide-y text-sm">
            {nw.byType.map((b) => (<li key={b.type} className="flex items-center justify-between py-3"><span className="font-medium">{tf(`accounts.types.${b.type}`)}</span><Amount value={b.value} locale={lng} className="font-semibold" /></li>))}
            <li className="flex justify-between py-2.5"><span>{t("owedToMe")}</span><Amount value={nw.owedToMe} locale={lng} tone="income" /></li>
          </ul>
        </Panel>
      </>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title={t("title")} description={t("subtitle")} actions={<ExportMenu from={range.from} to={range.to} />} />
      {tabs}
      {body}
    </div>
  );
}
