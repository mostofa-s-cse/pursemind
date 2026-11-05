import { CalendarClockIcon, CoinsIcon, PercentIcon, TrendingUpIcon } from "lucide-react";
import { Amount } from "@/components/shared/amount";
import { getT } from "@/i18n/server";
import { formatDate } from "@/lib/dates";
import { formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";

type Tone = "income" | "expense" | "warning" | "neutral";
const TONE: Record<Tone, string> = {
  income: "bg-income/14 text-income",
  expense: "bg-expense/14 text-expense",
  warning: "bg-warning/20 text-warning",
  neutral: "bg-chart-3/15 text-chart-3",
};

/** Four plain-language facts about the period, worked out from the numbers (no guessing): swipeable on phones, a row on desktop. */
export async function InsightsStrip({
  savingsRate,
  avgDailySpend,
  topDay,
  forecast,
}: {
  savingsRate: number | null;
  avgDailySpend: number;
  topDay: { date: string; value: number } | null;
  forecast: { projected: number; daysLeft: number };
}) {
  const { t, lng } = await getT("finance");
  const rateTone: Tone = savingsRate === null ? "neutral" : savingsRate >= 20 ? "income" : savingsRate >= 0 ? "warning" : "expense";

  const items: { key: string; icon: React.ReactNode; tone: Tone; label: string; value: React.ReactNode; hint: string }[] = [
    {
      key: "rate",
      icon: <PercentIcon />,
      tone: rateTone,
      label: t("dashboard.insights.savingsRate"),
      value: savingsRate === null ? "—" : `${formatNumber(savingsRate, lng, 1)}%`,
      hint: savingsRate !== null && savingsRate < 0 ? t("dashboard.insights.overspent") : t("dashboard.insights.savingsRateHint"),
    },
    {
      key: "avg",
      icon: <CoinsIcon />,
      tone: "neutral",
      label: t("dashboard.insights.avgDaily"),
      value: avgDailySpend > 0 ? <Amount value={avgDailySpend} locale={lng} className="font-semibold" /> : "—",
      hint: t("dashboard.insights.avgDailyHint"),
    },
    {
      key: "top",
      icon: <CalendarClockIcon />,
      tone: "expense",
      label: t("dashboard.insights.topDay"),
      value: topDay ? <Amount value={topDay.value} locale={lng} className="font-semibold" /> : "—",
      hint: topDay ? formatDate(topDay.date, lng, "short") : t("dashboard.insights.noSpend"),
    },
    {
      key: "forecast",
      icon: <TrendingUpIcon />,
      tone: forecast.projected < 0 ? "expense" : "income",
      label: t("dashboard.forecast.label"),
      value: <Amount value={forecast.projected} locale={lng} tone={forecast.projected < 0 ? "expense" : "neutral"} className="font-semibold" />,
      hint: forecast.daysLeft > 0 ? t("dashboard.forecast.hint", { n: formatNumber(forecast.daysLeft, lng, 0) }) : t("dashboard.forecast.hintToday"),
    },
  ];

  return (
    <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 @4xl/main:mx-0 @4xl/main:grid @4xl/main:grid-cols-4 @4xl/main:overflow-visible @4xl/main:px-0 sm:-mx-6 sm:scroll-px-6 sm:px-6">
      {items.map((i, idx) => (
        <li
          key={i.key}
          style={{ "--d": `${idx * 60}ms` } as React.CSSProperties}
          className="panel-surface card-lift press fade-up flex min-w-[68%] snap-start items-center gap-3 rounded-2xl border p-3.5 sm:min-w-56 @4xl/main:min-w-0"
        >
          <span className={cn("icon-anim grid size-10 shrink-0 place-items-center rounded-xl [&_svg]:size-5", TONE[i.tone])}>{i.icon}</span>
          <div className="min-w-0">
            <p className="truncate text-xs text-muted-foreground">{i.label}</p>
            <p className="num truncate text-lg font-semibold leading-tight">{i.value}</p>
            <p className="truncate text-[0.7rem] text-muted-foreground">{i.hint}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
