import type { Metadata } from "next";
import Link from "next/link";
import { addDays, format, getDay, parseISO, startOfMonth } from "date-fns";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { Amount } from "@/components/shared/amount";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { TransactionRow } from "@/features/transactions/transaction-row";
import { getCashflow } from "@/lib/data/reports";
import { listTransactions } from "@/lib/data/transactions";
import { requireUser } from "@/lib/data/session";
import { formatDate, formatMonth, monthEnd, monthStart, shiftMonth, today } from "@/lib/dates";
import { formatNumber, intlLocale } from "@/lib/money";
import { cn } from "@/lib/utils";
import { calendarSearchSchema, parseSearch } from "@/lib/schemas/search";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.calendar") };
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = parseSearch(calendarSearchSchema, await searchParams);
  const now = today();
  const month = monthStart(sp.month ? `${sp.month}-01` : now);
  const selected = sp.day ?? null;
  const { t, lng } = await getT("finance");
  const { t: tc } = await getT("common");
  const { supabase } = await requireUser();

  const range = { from: month, to: monthEnd(month) };
  const [flow, { data: rules }, { data: debts }, dayTx] = await Promise.all([
    getCashflow(range, "day"),
    supabase.from("recurring_transactions").select("description,amount,type,next_run_date").eq("is_active", true).gte("next_run_date", range.from).lte("next_run_date", range.to),
    supabase.from("debts").select("person_name,direction,due_date").eq("is_settled", false).gte("due_date", range.from).lte("due_date", range.to),
    selected ? listTransactions({ from: selected, to: selected, pageSize: 50 }) : Promise.resolve(null),
  ]);

  const byDay = new Map(flow.map((f) => [f.bucket, f]));
  const dueByDay = new Map<string, number>();
  for (const r of rules ?? []) dueByDay.set(r.next_run_date, (dueByDay.get(r.next_run_date) ?? 0) + 1);
  for (const d of debts ?? []) if (d.due_date) dueByDay.set(d.due_date, (dueByDay.get(d.due_date) ?? 0) + 1);

  // Saturday-first week, matching the Bangladeshi calendar.
  const first = parseISO(month);
  const lead = (getDay(first) + 1) % 7;
  const total = flow.length;
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => format(addDays(startOfMonth(first), i), "yyyy-MM-dd"))];
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(intlLocale(lng), { weekday: "short" }).format(addDays(parseISO("2026-10-24"), i)), // 24 Oct 2026 is a Saturday
  );

  const nav = (m: string) => `/calendar?month=${m.slice(0, 7)}`;
  const dueOnSelected = selected
    ? [
        ...(rules ?? []).filter((r) => r.next_run_date === selected).map((r) => ({ label: r.description, tone: r.type })),
        ...(debts ?? []).filter((d) => d.due_date === selected).map((d) => ({ label: `${d.person_name} (${d.direction === "lent" ? t("debts.theyOweYou") : t("debts.youOweThem")})`, tone: d.direction })),
      ]
    : [];

  return (
    <div className="space-y-5">
      <PageHeader title={t("calendar.title")} description={t("calendar.subtitle")} />

      <nav aria-label={t("budgets.month")} className="flex items-center justify-between rounded-2xl border bg-card px-2 py-1.5">
        <Link href={nav(shiftMonth(month, -1))} aria-label={formatMonth(shiftMonth(month, -1), lng)} className="grid size-10 place-items-center rounded-xl hover:bg-muted">
          <ChevronLeftIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
        </Link>
        <p className="font-medium" aria-live="polite">{formatMonth(month, lng)}</p>
        <Link href={nav(shiftMonth(month, 1))} aria-label={formatMonth(shiftMonth(month, 1), lng)} className="grid size-10 place-items-center rounded-xl hover:bg-muted">
          <ChevronRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </nav>

      <div className="rounded-2xl border bg-card p-2 sm:p-4">
        <div className="grid grid-cols-7 gap-1 pb-2 text-center text-xs font-medium text-muted-foreground" aria-hidden="true">
          {weekdays.map((w) => (<span key={w}>{w}</span>))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (!d) return <span key={`b${i}`} />;
            const f = byDay.get(d);
            const due = dueByDay.get(d);
            const isToday = d === now;
            const isSel = d === selected;
            const label = `${formatDate(d, lng, "long")}${f?.expense ? `, ${tc("kind.expense")} ${f.expense}` : ""}${f?.income ? `, ${tc("kind.income")} ${f.income}` : ""}`;
            return (
              <Link
                key={d}
                href={`/calendar?month=${month.slice(0, 7)}&day=${d}`}
                aria-label={label}
                aria-current={isToday ? "date" : undefined}
                className={cn(
                  "flex min-h-16 flex-col items-start rounded-xl border p-1.5 text-start transition-colors hover:bg-muted sm:min-h-24 sm:p-2",
                  isSel ? "border-primary bg-primary/5" : "border-transparent",
                  isToday && "bg-accent/60",
                )}
              >
                <span className={cn("num text-xs font-medium sm:text-sm", isToday && "grid size-6 place-items-center rounded-full bg-primary text-primary-foreground")}>
                  {formatNumber(Number(d.slice(8)), lng, 0)}
                </span>
                {f?.expense ? <span className="num mt-auto w-full truncate text-[0.62rem] font-medium text-expense sm:text-xs">−{formatNumber(f.expense, lng, 0)}</span> : null}
                {f?.income ? <span className="num w-full truncate text-[0.62rem] font-medium text-income sm:text-xs">+{formatNumber(f.income, lng, 0)}</span> : null}
                {due ? <span className="mt-0.5 size-1.5 rounded-full bg-warning" title={t("calendar.due")} /> : null}
              </Link>
            );
          })}
        </div>
        <p className="mt-3 flex items-center gap-2 px-1 text-xs text-muted-foreground"><span className="size-2 rounded-full bg-warning" aria-hidden="true" />{t("calendar.dueLegend")}</p>
      </div>

      {selected && (
        <section className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5" aria-live="polite">
          <h2 className="font-semibold">{formatDate(selected, lng, "long")}</h2>
          {dueOnSelected.length > 0 && (
            <ul className="space-y-1.5">
              {dueOnSelected.map((d, i) => (
                <li key={i} className="flex items-center gap-2 rounded-lg bg-warning/12 px-3 py-2 text-sm"><span className="size-2 rounded-full bg-warning" aria-hidden="true" />{t("calendar.due")}: {d.label}</li>
              ))}
            </ul>
          )}
          {dayTx && dayTx.rows.length > 0 ? (
            <ul className="divide-y">
              {dayTx.rows.map((tx) => (
                <TransactionRow key={tx.id} tx={tx} locale={lng} labels={{ transfer: tc("kind.transfer"), adjustment: tc("kind.adjustment"), fallback: t("transactions.untitled") }} />
              ))}
            </ul>
          ) : dueOnSelected.length === 0 ? (
            <EmptyState className="border-0 py-6" title={t("calendar.noActivity")} />
          ) : null}
          {byDay.get(selected) && (
            <p className="flex justify-between border-t pt-3 text-sm">
              <span className="text-muted-foreground">{tc("kind.income")}: <Amount value={byDay.get(selected)!.income} locale={lng} tone="income" /></span>
              <span className="text-muted-foreground">{tc("kind.expense")}: <Amount value={byDay.get(selected)!.expense} locale={lng} tone="expense" /></span>
            </p>
          )}
        </section>
      )}
    </div>
  );
}
