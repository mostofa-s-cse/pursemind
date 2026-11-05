import Link from "next/link";
import { ArrowDownLeftIcon, ArrowUpRightIcon, ChevronLeftIcon, ChevronRightIcon, ScaleIcon } from "lucide-react";
import { Amount } from "@/components/shared/amount";
import { getT } from "@/i18n/server";
import { formatMonth } from "@/lib/dates";
import { formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";

type Summary = { income: number; expense: number; net: number; spendDays: number };

/** The month's title with previous, next and "today", and what the month added up to. */
export async function CalendarHeader({ month, prev, next, todayHref, isCurrent, summary }: {
  month: string;
  prev: string;
  next: string;
  todayHref: string;
  isCurrent: boolean;
  summary: Summary;
}) {
  const { t, lng } = await getT("finance");
  const { t: tc } = await getT("common");
  const nav = "grid size-10 place-items-center rounded-xl border bg-background transition-colors hover:bg-muted";
  const chips = [
    { key: "income", icon: <ArrowDownLeftIcon />, label: tc("kind.income"), value: <Amount value={summary.income} locale={lng} tone="income" className="font-semibold" />, tone: "bg-income/14 text-income" },
    { key: "expense", icon: <ArrowUpRightIcon />, label: tc("kind.expense"), value: <Amount value={summary.expense} locale={lng} tone="expense" className="font-semibold" />, tone: "bg-expense/14 text-expense" },
    { key: "net", icon: <ScaleIcon />, label: t("calendar.net"), value: <Amount value={summary.net} locale={lng} tone="auto" className="font-semibold" />, tone: "bg-chart-3/15 text-chart-3" },
  ];

  return (
    <section className="panel-surface fade-up rounded-2xl border p-3 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={prev} aria-label={t("budgets.month")} className={nav} scroll={false}>
            <ChevronLeftIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
          </Link>
          <h2 className="min-w-36 text-center text-lg font-semibold tracking-tight sm:min-w-44 sm:text-xl" aria-live="polite">{formatMonth(month, lng)}</h2>
          <Link href={next} aria-label={t("budgets.month")} className={nav} scroll={false}>
            <ChevronRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>
        <Link href={todayHref} aria-current={isCurrent ? "date" : undefined} className={cn("inline-flex h-10 items-center rounded-xl border px-4 text-sm font-medium transition-colors", isCurrent ? "pointer-events-none bg-muted text-muted-foreground" : "bg-background hover:bg-muted")}>
          {t("calendar.today")}
        </Link>
      </div>

      <ul className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
        {chips.map((c) => (
          <li key={c.key} className="min-w-0 rounded-xl bg-muted/50 p-2.5 sm:p-3">
            <p className="flex items-center gap-1.5 text-[0.7rem] text-muted-foreground sm:text-xs">
              <span className={cn("grid size-5 shrink-0 place-items-center rounded-md [&_svg]:size-3", c.tone)}>{c.icon}</span>
              <span className="truncate">{c.label}</span>
            </p>
            <p className="num mt-1 truncate text-sm sm:text-base">{c.value}</p>
          </li>
        ))}
      </ul>
      {summary.spendDays > 0 && <p className="mt-2.5 px-0.5 text-xs text-muted-foreground">{t("calendar.spendDays", { n: formatNumber(summary.spendDays, lng, 0) })}</p>}
    </section>
  );
}
