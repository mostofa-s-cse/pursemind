import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { CalendarGrid } from "@/features/calendar/calendar-grid";
import { CalendarHeader } from "@/features/calendar/calendar-header";
import { DayPanel, type DueItem } from "@/features/calendar/day-panel";
import { monthCells, monthSummary } from "@/lib/data/calendar-insights";
import { getCashflow } from "@/lib/data/reports";
import { listTransactions } from "@/lib/data/transactions";
import { requireUser } from "@/lib/data/session";
import { listRecurring } from "@/lib/data/recurring";
import { listTodosForMonth } from "@/lib/data/todos";
import { monthEnd, monthStart, shiftMonth, today } from "@/lib/dates";
import { subMoney } from "@/lib/money";
import { calendarSearchSchema, parseSearch } from "@/lib/schemas/search";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.calendar") };
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = parseSearch(calendarSearchSchema, await searchParams);
  const now = today();
  const month = monthStart(sp.month ? `${sp.month}-01` : now);
  const isCurrentMonth = month === monthStart(now);
  // Opening the current month with no day picked shows today, so the side panel is never empty.
  const selected = sp.day ?? (isCurrentMonth ? now : null);
  const { t } = await getT("finance");
  const { supabase } = await requireUser();

  const range = { from: month, to: monthEnd(month) };
  const [flow, rules, { data: debts }, dayTx, monthTodos] = await Promise.all([
    getCashflow(range, "day"),
    listRecurring({ activeOnly: true, window: range }),
    supabase.from("debts").select("id,person_name,direction,principal,paid_amount,due_date").eq("is_settled", false).gte("due_date", range.from).lte("due_date", range.to),
    selected ? listTransactions({ from: selected, to: selected, pageSize: 50 }) : Promise.resolve(null),
    listTodosForMonth(range),
  ]);
  const todoDays = [...new Set(monthTodos.filter((td) => !td.done && td.dueDate).map((td) => td.dueDate as string))];

  const byDay = new Map(flow.map((f) => [f.bucket, f]));
  const summary = monthSummary(flow);

  // Everything due this month: recurring bills and salaries, and debts with a due date.
  const due: DueItem[] = [
    ...rules.map((r) => ({ kind: "bill" as const, id: `r-${r.id}`, title: r.description, date: r.next_run_date, amount: r.amount, direction: r.type === "income" ? ("in" as const) : ("out" as const) })),
    ...(debts ?? []).filter((d) => d.due_date).map((d) => ({ kind: "debt" as const, id: `d-${d.id}`, title: d.person_name, date: d.due_date as string, amount: subMoney(d.principal, d.paid_amount), direction: d.direction === "lent" ? ("in" as const) : ("out" as const) })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const dueByDay = new Map<string, number>();
  for (const d of due) dueByDay.set(d.date, (dueByDay.get(d.date) ?? 0) + 1);

  return (
    <div className="space-y-5">
      <PageHeader title={t("calendar.title")} description={t("calendar.subtitle")} />

      <CalendarHeader
        month={month}
        now={now}
        prev={`/calendar?month=${shiftMonth(month, -1).slice(0, 7)}`}
        next={`/calendar?month=${shiftMonth(month, 1).slice(0, 7)}`}
        todayHref={`/calendar?month=${now.slice(0, 7)}&day=${now}`}
        isCurrent={isCurrentMonth && selected === now}
        summary={summary}
      />

      <div className="grid grid-cols-1 items-start gap-4 @4xl/main:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <CalendarGrid month={month} cells={monthCells(month)} byDay={byDay} dueByDay={dueByDay} todoDays={todoDays} maxExpense={summary.maxExpense} selected={selected} now={now} />
        <DayPanel
          month={month}
          selected={selected}
          dayTx={dayTx?.rows ?? []}
          dueOnDay={selected ? due.filter((d) => d.date === selected) : []}
          todos={selected ? monthTodos.filter((td) => td.dueDate === selected) : []}
          dayTotals={selected ? byDay.get(selected) ?? null : null}
          monthDue={due.slice(0, 8)}
          topDays={summary.topDays}
        />
      </div>
    </div>
  );
}
