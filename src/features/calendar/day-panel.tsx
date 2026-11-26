import Link from "next/link";
import { CalendarCheckIcon, CalendarDaysIcon, FlameIcon, HandCoinsIcon, ListChecksIcon, RepeatIcon } from "lucide-react";
import { Amount } from "@/components/shared/amount";
import { EmptyState } from "@/components/shared/empty-state";
import { getT } from "@/i18n/server";
import { AddTransactionButton } from "@/features/transactions/add-button";
import { TodoAdd } from "@/features/todos/todo-add";
import { TodoRow } from "@/features/todos/todo-row";
import type { Todo } from "@/lib/data/todos-core";
import { TransactionRow } from "@/features/transactions/transaction-row";
import { formatDate } from "@/lib/dates";
import type { TransactionWithRefs } from "@/types/domain";
import { cn } from "@/lib/utils";

export type DueItem = { kind: "bill" | "debt"; id: string; title: string; date: string; amount: number; direction: "in" | "out" };

function DueList({ items, lng, showDate }: { items: DueItem[]; lng: string; showDate: boolean }) {
  return (
    <ul className="space-y-1.5">
      {items.map((i) => {
        const Icon = i.kind === "bill" ? RepeatIcon : HandCoinsIcon;
        return (
          <li key={i.id}>
            <Link href={i.kind === "bill" ? "/recurring" : "/debts"} className="flex items-center gap-3 rounded-xl bg-warning/10 px-3 py-2.5 transition-colors hover:bg-warning/15">
              <span className={cn("icon-anim grid size-9 shrink-0 place-items-center rounded-lg", i.direction === "in" ? "bg-income/14 text-income" : "bg-expense/14 text-expense")}>
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{i.title}</span>
                {showDate && <span className="block text-xs text-muted-foreground">{formatDate(i.date, lng, "short")}</span>}
              </span>
              <Amount value={i.amount} locale={lng} tone={i.direction === "in" ? "income" : "expense"} signed className="shrink-0 text-sm font-semibold" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The right-hand side of the calendar. With a day picked: its totals, what is due, its transactions and a shortcut to
 * add one for that date. Without one: what is still due this month and the three heaviest spending days.
 */
export async function DayPanel({ month, selected, dayTx, dueOnDay, todos, dayTotals, monthDue, topDays }: {
  month: string;
  selected: string | null;
  dayTx: TransactionWithRefs[];
  dueOnDay: DueItem[];
  todos: Todo[];
  dayTotals: { income: number; expense: number } | null;
  monthDue: DueItem[];
  topDays: { date: string; value: number }[];
}) {
  const { t, lng } = await getT("finance");
  const { t: tc } = await getT("common");
  const { t: tt } = await getT("todos");
  const base = `/calendar?month=${month.slice(0, 7)}`;

  if (!selected) {
    return (
      <aside className="panel-surface fade-up space-y-5 rounded-3xl border p-4 sm:p-5 @4xl/main:sticky @4xl/main:top-20" aria-live="polite">
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDaysIcon className="size-4" aria-hidden="true" />{t("calendar.pickDay")}</p>
        <div>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold"><CalendarCheckIcon className="size-4 text-warning" aria-hidden="true" />{t("calendar.upcoming")}</h2>
          {monthDue.length > 0 ? <DueList items={monthDue} lng={lng} showDate /> : <p className="rounded-xl bg-muted/50 px-3 py-3 text-sm text-muted-foreground">{t("calendar.noDue")}</p>}
        </div>
        {topDays.length > 0 && (
          <div>
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold"><FlameIcon className="size-4 text-expense" aria-hidden="true" />{t("calendar.topDays")}</h2>
            <ul className="space-y-1">
              {topDays.map((d) => (
                <li key={d.date}>
                  <Link href={`${base}&day=${d.date}`} scroll={false} className="flex items-center justify-between rounded-lg px-2 py-2 text-sm transition-colors hover:bg-muted">
                    <span>{formatDate(d.date, lng, "medium")}</span>
                    <Amount value={d.value} locale={lng} tone="expense" className="font-semibold" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    );
  }

  const net = dayTotals ? dayTotals.income - dayTotals.expense : 0;
  return (
    <aside key={selected} className="panel-surface fade-up space-y-4 rounded-3xl border p-4 sm:p-5 @4xl/main:sticky @4xl/main:top-20" aria-live="polite">
      <header>
        <h2 className="font-display text-lg font-bold tracking-tight">{formatDate(selected, lng, "long")}</h2>
        {dayTotals && (dayTotals.income > 0 || dayTotals.expense > 0) && (
          <ul className="mt-3 grid grid-cols-3 gap-2 text-center">
            <li className="rounded-xl bg-income/10 px-2 py-2"><p className="text-[0.7rem] text-muted-foreground">{tc("kind.income")}</p><p className="num text-sm"><Amount value={dayTotals.income} locale={lng} tone="income" className="font-semibold" /></p></li>
            <li className="rounded-xl bg-expense/10 px-2 py-2"><p className="text-[0.7rem] text-muted-foreground">{tc("kind.expense")}</p><p className="num text-sm"><Amount value={dayTotals.expense} locale={lng} tone="expense" className="font-semibold" /></p></li>
            <li className="rounded-xl bg-muted/60 px-2 py-2"><p className="text-[0.7rem] text-muted-foreground">{t("calendar.netDay")}</p><p className="num text-sm"><Amount value={net} locale={lng} tone="auto" className="font-semibold" /></p></li>
          </ul>
        )}
      </header>

      {dueOnDay.length > 0 && (
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><CalendarCheckIcon className="size-4 text-warning" aria-hidden="true" />{t("calendar.due")}</h3>
          <DueList items={dueOnDay} lng={lng} showDate={false} />
        </div>
      )}

      {dayTx.length > 0 ? (
        <ul className="divide-y">
          {dayTx.map((tx) => (
            <TransactionRow key={tx.id} tx={tx} locale={lng} labels={{ transfer: tc("kind.transfer"), adjustment: tc("kind.adjustment"), fallback: t("transactions.untitled") }} />
          ))}
        </ul>
      ) : dueOnDay.length === 0 && todos.length === 0 ? (
        <EmptyState className="border-0 py-6" title={t("calendar.noActivity")} />
      ) : null}

      <div>
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><ListChecksIcon className="size-4 text-primary" aria-hidden="true" />{tt("calendar.title")}</h3>
        {todos.length > 0 && (
          <ul className="mb-2">
            {todos.map((td) => (<TodoRow key={td.id} todo={td} lng={lng} showDate={false} />))}
          </ul>
        )}
        <TodoAdd fixedDate={selected} placeholder={tt("calendar.add")} />
      </div>

      <AddTransactionButton variant="outline" className="w-full border-[#0b7a5c]/35 bg-[#0b7a5c]/10 font-semibold text-[#0b7a5c] hover:bg-[#0b7a5c]/18 hover:text-[#0b7a5c] dark:border-[#3dd6a0]/35 dark:bg-[#3dd6a0]/12 dark:text-[#6fe3b9] dark:hover:bg-[#3dd6a0]/20 dark:hover:text-[#6fe3b9]" defaults={{ date: selected }} />
    </aside>
  );
}
