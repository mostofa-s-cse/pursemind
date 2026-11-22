import Link from "next/link";
import { ArrowDownLeftIcon, ArrowUpRightIcon, CalendarCheckIcon, CalendarDaysIcon, ChevronLeftIcon, ChevronRightIcon, ScaleIcon } from "lucide-react";
import { PrivateAmount } from "@/components/shared/private-amount";
import { getT } from "@/i18n/server";
import { formatDate, formatMonth } from "@/lib/dates";
import { formatMoney, formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";

type Summary = { income: number; expense: number; net: number; spendDays: number };

/** The month's title with previous, next and "today", and what the month added up to (three colourful cards). */
export async function CalendarHeader({ month, now, prev, next, todayHref, isCurrent, summary }: {
  month: string;
  /** Today, YYYY-MM-DD: the button shows its date, so it is always the real current day. */
  now: string;
  prev: string;
  next: string;
  todayHref: string;
  isCurrent: boolean;
  summary: Summary;
}) {
  const { t, lng } = await getT("finance");
  const { t: tc } = await getT("common");
  const nav = "grid size-10 shrink-0 place-items-center rounded-full bg-muted/70 transition-colors hover:bg-primary/15 hover:text-primary";
  const cards = [
    { key: "income", Icon: ArrowDownLeftIcon, label: tc("kind.income"), value: summary.income, from: "#1fb584", to: "#0b6b52" },
    { key: "expense", Icon: ArrowUpRightIcon, label: tc("kind.expense"), value: summary.expense, from: "#f0624d", to: "#a62b4a" },
    { key: "net", Icon: ScaleIcon, label: t("calendar.net"), value: summary.net, from: "#4f6ff0", to: "#2c3fa8" },
  ];

  return (
    <section className="fade-up space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-full border bg-card p-1.5 shadow-sm">
        <div className="flex min-w-0 flex-1 items-center justify-between gap-1.5 sm:flex-none sm:justify-start sm:gap-3">
          <Link href={prev} aria-label={t("budgets.month")} className={nav} scroll={false}>
            <ChevronLeftIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
          </Link>
          <h2 className="font-display min-w-0 truncate text-center text-base font-bold tracking-tight sm:min-w-44 sm:text-lg" aria-live="polite">{formatMonth(month, lng)}</h2>
          <Link href={next} aria-label={t("budgets.month")} className={nav} scroll={false}>
            <ChevronRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>
        <Link
          href={todayHref}
          aria-current={isCurrent ? "date" : undefined}
          className={cn("inline-flex h-10 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition-colors", isCurrent ? "pointer-events-none bg-muted/60 text-muted-foreground" : "bg-primary text-primary-foreground hover:bg-primary/90")}
        >
          {isCurrent ? <CalendarCheckIcon className="me-1.5 size-4" aria-hidden="true" /> : <CalendarDaysIcon className="me-1.5 size-4" aria-hidden="true" />}
          {t("calendar.today")} · {formatDate(now, lng, "short")}
        </Link>
      </div>

      <ul className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {cards.map(({ key, Icon, label, value, from, to }) => (
          <li
            key={key}
            className="relative isolate min-w-0 overflow-hidden rounded-[1.2rem] p-3 text-white shadow-[0_12px_22px_-16px_var(--c)] sm:rounded-[1.4rem] sm:p-5"
            style={{ "--c": from, background: `radial-gradient(110% 90% at 100% 0%, color-mix(in oklch, ${from} 70%, white 16%) 0%, transparent 58%), linear-gradient(150deg, ${from}, ${to})` } as React.CSSProperties}
          >
            <span className="pointer-events-none absolute -end-8 -top-10 -z-10 size-24 rounded-full bg-white/12" aria-hidden="true" />
            <span className="pointer-events-none absolute -bottom-12 -start-6 -z-10 size-24 rounded-full bg-black/10" aria-hidden="true" />
            <div className="flex items-center justify-between gap-1.5">
              <p className="truncate text-xs font-medium text-white/85 sm:text-sm">{label}</p>
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/20 ring-1 ring-white/25 sm:size-9 sm:rounded-xl [&_svg]:size-3.5 sm:[&_svg]:size-[1.1rem]">
                <Icon aria-hidden="true" />
              </span>
            </div>
            <p className="num font-display mt-3 truncate text-base font-extrabold leading-none tracking-tight sm:mt-4 sm:text-2xl">
              <PrivateAmount>{formatMoney(value, lng)}</PrivateAmount>
            </p>
          </li>
        ))}
      </ul>
      {summary.spendDays > 0 && <p className="px-1 text-xs text-muted-foreground">{t("calendar.spendDays", { n: formatNumber(summary.spendDays, lng, 0) })}</p>}
    </section>
  );
}
