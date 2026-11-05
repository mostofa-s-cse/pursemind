import Link from "next/link";
import { CalendarCheckIcon, HandCoinsIcon, RepeatIcon } from "lucide-react";
import { Amount } from "@/components/shared/amount";
import { EmptyState } from "@/components/shared/empty-state";
import { getT } from "@/i18n/server";
import { daysInclusive, formatDate, today } from "@/lib/dates";
import { formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Panel } from "./stat-card";

export type UpcomingItem = { kind: "bill" | "debt"; id: string; title: string; date: string; amount: number; direction: "in" | "out" };

/** Recurring bills and debts due in the next two weeks (and anything overdue), soonest first. */
export async function UpcomingCard({ items }: { items: UpcomingItem[] }) {
  const { t, lng } = await getT("finance");
  const now = today();

  const when = (date: string) => {
    const days = date === now ? 0 : date < now ? -daysInclusive(date, now) + 1 : daysInclusive(now, date) - 1;
    if (days < 0) return { text: t("dashboard.upcoming.overdue"), overdue: true };
    if (days === 0) return { text: t("dashboard.upcoming.today"), overdue: false };
    if (days === 1) return { text: t("dashboard.upcoming.tomorrow"), overdue: false };
    return { text: t("dashboard.upcoming.inDays", { n: formatNumber(days, lng, 0) }), overdue: false };
  };

  return (
    <Panel title={t("dashboard.upcoming.title")} className="panel-surface h-full" action={<CalendarCheckIcon className="size-4 text-muted-foreground" aria-hidden="true" />}>
      {items.length === 0 ? (
        <EmptyState className="border-0 p-0 py-5" icon={<CalendarCheckIcon />} title={t("dashboard.upcoming.empty")} />
      ) : (
        <ul className="space-y-1">
          {items.map((i) => {
            const w = when(i.date);
            const Icon = i.kind === "bill" ? RepeatIcon : HandCoinsIcon;
            return (
              <li key={i.id}>
                <Link href={i.kind === "bill" ? "/recurring" : "/debts"} className="press -mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted/60">
                  <span className={cn("icon-anim grid size-10 shrink-0 place-items-center rounded-xl", i.direction === "in" ? "bg-income/14 text-income" : "bg-expense/14 text-expense")}>
                    <Icon className="size-4.5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{i.title}</span>
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span className={cn(w.overdue && "font-medium text-expense")}>{w.text}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDate(i.date, lng, "short")}</span>
                    </span>
                  </span>
                  <Amount value={i.amount} locale={lng} tone={i.direction === "in" ? "income" : "expense"} signed className="shrink-0 text-sm font-semibold" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
