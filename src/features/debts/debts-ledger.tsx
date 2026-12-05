"use client";

import { useMemo, useState } from "react";
import { useT } from "next-i18next/client";
import { ChevronDownIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Amount } from "@/components/shared/amount";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate, resolveRange, today, type DateRange } from "@/lib/dates";
import { formatNumber, intlLocale, sumMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { Debt } from "@/types/domain";
import { deleteDebt } from "./actions";
import { DebtFormButton } from "./debt-forms";
import { EntryButton, type PersonOption } from "./entry-form";
import { inRange, withRunningBalance, type LedgerLine, type Person } from "./people";

type Filter = "all" | "in" | "out" | "done";
type RangeKind = "all" | "week" | "month" | "custom";
type Range = { kind: RangeKind; from: string; to: string };

const LATEST = 4;
const ALL_TIME: Range = { kind: "all", from: "", to: "" };

function boundsOf(r: Range): DateRange | null {
  if (r.kind === "all") return null;
  if (r.kind === "custom") return { from: r.from || "0000-01-01", to: r.to || "9999-12-31" };
  return resolveRange(r.kind);
}

export function DebtsLedger({ people, debts }: { people: Person[]; debts: Debt[] }) {
  const { t, i18n } = useT("finance");
  const locale = i18n.language;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [ranges, setRanges] = useState<Record<string, Range>>({});
  const [showAll, setShowAll] = useState<Set<string>>(new Set());
  const debtById = useMemo(() => new Map(debts.map((d) => [d.id, d])), [debts]);
  const options: PersonOption[] = useMemo(
    () => people.map((p) => ({ key: p.key, name: p.name, balance: p.balance, openLent: p.openLent, openBorrowed: p.openBorrowed })),
    [people],
  );

  const toggle = (set: Set<string>, key: string) => {
    const next = new Set(set);
    if (!next.delete(key)) next.add(key);
    return next;
  };

  const counts = {
    all: people.length,
    in: people.filter((p) => p.balance > 0).length,
    out: people.filter((p) => p.balance < 0).length,
    done: people.filter((p) => p.balance === 0).length,
  };
  const q = query.trim().toLocaleLowerCase();
  const rows = people
    .filter((p) => p.key.includes(q) && (filter === "all" || (filter === "in" && p.balance > 0) || (filter === "out" && p.balance < 0) || (filter === "done" && p.balance === 0)))
    .sort((a, b) => Number(a.balance === 0) - Number(b.balance === 0) || Math.abs(b.balance) - Math.abs(a.balance) || a.name.localeCompare(b.name));

  const records = (n: number) => t("debts.records", { count: n, formatted: formatNumber(n, locale, 0) });

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("debts.search")} aria-label={t("debts.search")} className="h-10 ps-9" />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("debts.title")}>
          {(
            [
              ["all", t("debts.filterAll")],
              ["in", t("debts.filterOwedToMe")],
              ["out", t("debts.filterIOwe")],
              ["done", t("debts.filterSettled")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={cn("rounded-full border px-3 py-1.5 text-sm transition-colors", filter === key ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted/60")}
            >
              {label} <span className="num opacity-70">{formatNumber(counts[key], locale, 0)}</span>
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<SearchIcon />} title={t("debts.noMatch")} description="" />
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {rows.map((p) => {
            const open = expanded.has(p.key);
            const overdue = p.balance !== 0 && p.dueDate !== null && p.dueDate < today();
            return (
              <li key={p.key}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setExpanded((s) => toggle(s, p.key))}
                  className="flex w-full items-center gap-3 px-3 py-3 text-start transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 sm:px-4"
                >
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-xl font-display font-bold text-white",
                      p.balance > 0 ? "bg-income" : p.balance < 0 ? "bg-expense" : "bg-muted-foreground/60",
                    )}
                    aria-hidden="true"
                  >
                    {Array.from(p.name)[0]?.toUpperCase() ?? "?"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{p.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {records(p.events.length)} · {t("debts.lastOn", { date: formatDate(p.lastDate, locale, "short") })}
                      {overdue && <span className="ms-1.5 rounded-full bg-expense/12 px-1.5 py-0.5 font-medium text-expense">{t("debts.overdue")} {formatDate(p.dueDate!, locale, "short")}</span>}
                    </span>
                  </span>
                  <span className="text-end">
                    {p.balance === 0 ? (
                      <span className="text-sm font-semibold text-muted-foreground">{t("debts.settled")}</span>
                    ) : (
                      <>
                        <Amount value={Math.abs(p.balance)} locale={locale} tone={p.balance > 0 ? "income" : "expense"} className="text-sm font-semibold" />
                        <span className="block text-xs text-muted-foreground">{p.balance > 0 ? t("debts.owesYou") : t("debts.youOwe")}</span>
                      </>
                    )}
                  </span>
                  <ChevronDownIcon className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
                </button>

                {open && (
                  <PersonHistory
                    person={p}
                    people={options}
                    range={ranges[p.key] ?? ALL_TIME}
                    onRange={(r) => setRanges((s) => ({ ...s, [p.key]: r }))}
                    all={showAll.has(p.key)}
                    onToggleAll={() => setShowAll((s) => toggle(s, p.key))}
                    debtById={debtById}
                    locale={locale}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function PersonHistory({
  person,
  people,
  range,
  onRange,
  all,
  onToggleAll,
  debtById,
  locale,
}: {
  person: Person;
  people: PersonOption[];
  range: Range;
  onRange: (r: Range) => void;
  all: boolean;
  onToggleAll: () => void;
  debtById: Map<string, Debt>;
  locale: string;
}) {
  const { t } = useT("finance");
  const bounds = boundsOf(range);
  // The balance column counts from the first record, so a filter never changes it.
  const lines = useMemo(() => inRange(withRunningBalance(person.events), bounds).reverse(), [person.events, bounds?.from, bounds?.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const given = sumMoney(lines.filter((l) => l.kind === "gave" || l.kind === "took").map((l) => l.amount));
  const repaid = sumMoney(lines.filter((l) => l.kind === "recv" || l.kind === "paid").map((l) => l.amount));
  const visible = all ? lines : lines.slice(0, LATEST);
  const hidden = lines.length > LATEST;

  // With everything shown, months get a header with that month's net movement.
  const groups: { month: string; net: number; lines: LedgerLine[] }[] = [];
  if (all) {
    for (const l of visible) {
      const month = l.date.slice(0, 7);
      const g = groups[groups.length - 1];
      if (g && g.month === month) {
        g.lines.push(l);
        g.net = sumMoney([g.net, l.delta]);
      } else groups.push({ month, net: l.delta, lines: [l] });
    }
  }

  const ranges: [RangeKind, string][] = [
    ["all", t("debts.rangeAll")],
    ["week", t("debts.rangeWeek")],
    ["month", t("debts.rangeMonth")],
    ["custom", t("debts.rangeCustom")],
  ];
  const line = (l: LedgerLine) => {
    const debt = debtById.get(l.debtId);
    const loan = l.kind === "gave" || l.kind === "took";
    return (
      <li key={l.id} className="flex items-center gap-2 border-t border-dashed py-2 text-sm first:border-t-0">
        <span className="min-w-0 flex-1">
          <span className="block truncate">{t(`debts.evt.${l.kind}`)}</span>
          <span className="block truncate text-xs text-muted-foreground">{[formatDate(l.date, locale, "short"), l.note].filter(Boolean).join(" · ")}</span>
        </span>
        <span className="shrink-0 text-end">
          <Amount value={Math.abs(l.delta)} locale={locale} tone={l.delta > 0 ? "income" : "expense"} signed hideIcon className="block text-sm font-semibold" />
          <span className="block text-[0.7rem] text-muted-foreground">
            {t("debts.colBalance")} <Amount value={Math.abs(l.balance)} locale={locale} hideIcon className="text-[0.7rem] font-normal text-muted-foreground" />
          </span>
        </span>
        <span className="flex w-14 shrink-0 justify-end">
          {loan && debt && (
            <>
              <DebtFormButton debt={debt} edit />
              <ConfirmButton label={t("debts.deleteLoan")} action={deleteDebt.bind(null, debt.id)} variant="ghost" size="icon-sm" iconOnly>
                <Trash2Icon className="text-destructive" aria-hidden="true" />
              </ConfirmButton>
            </>
          )}
        </span>
      </li>
    );
  };

  return (
    <div className="space-y-3 bg-muted/30 px-3 py-3 sm:px-4">
      <div className="flex flex-wrap gap-1.5">
        {ranges.map(([kind, label]) => (
          <button
            key={kind}
            type="button"
            aria-pressed={range.kind === kind}
            onClick={() => onRange({ ...range, kind })}
            className={cn("rounded-full border px-2.5 py-1 text-xs transition-colors", range.kind === kind ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted/60")}
          >
            {label}
          </button>
        ))}
      </div>
      {range.kind === "custom" && (
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-xs text-muted-foreground">
            {t("debts.rangeFrom")}
            <Input type="date" value={range.from} max={range.to || undefined} onChange={(e) => onRange({ ...range, from: e.target.value })} className="h-9" />
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            {t("debts.rangeTo")}
            <Input type="date" value={range.to} min={range.from || undefined} onChange={(e) => onRange({ ...range, to: e.target.value })} className="h-9" />
          </label>
        </div>
      )}
      {bounds && lines.length > 0 && (
        <p className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
          <span>{t("debts.records", { count: lines.length, formatted: formatNumber(lines.length, locale, 0) })}</span>
          <span>
            {t("debts.rangeGiven")} <Amount value={given} locale={locale} hideIcon className="text-xs font-semibold text-foreground" /> · {t("debts.rangeRepaid")}{" "}
            <Amount value={repaid} locale={locale} hideIcon className="text-xs font-semibold text-foreground" />
          </span>
        </p>
      )}

      {lines.length === 0 ? (
        <p className="py-3 text-center text-sm text-muted-foreground">{t("debts.rangeNone")}</p>
      ) : (
        <div>
          {all ? (
            <div className="max-h-72 overflow-y-auto rounded-lg">
              {groups.map((g) => (
                <section key={g.month}>
                  <h3 className="sticky top-0 flex justify-between bg-muted px-1 py-1.5 text-xs font-semibold">
                    <span>{new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${g.month}-01T00:00:00Z`))}</span>
                    <span className="text-muted-foreground">
                      <Amount value={Math.abs(g.net)} locale={locale} tone={g.net > 0 ? "income" : "expense"} signed hideIcon className="text-xs font-semibold" /> {t("debts.monthNet")}
                    </span>
                  </h3>
                  <ul>{g.lines.map(line)}</ul>
                </section>
              ))}
            </div>
          ) : (
            <ul>{visible.map(line)}</ul>
          )}
          {hidden && (
            <button type="button" onClick={onToggleAll} className="mt-2 w-full rounded-lg border border-dashed py-2 text-sm text-muted-foreground hover:bg-muted/60">
              {all ? t("debts.showLatest", { formatted: formatNumber(LATEST, locale, 0) }) : t("debts.showAll", { formatted: formatNumber(lines.length, locale, 0) })}
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        {person.openLent > 0 && <EntryButton people={people} personName={person.name} kind="recv" label={t("debts.payReceived")} variant="outline" size="sm" />}
        {person.openBorrowed > 0 && <EntryButton people={people} personName={person.name} kind="paid" label={t("debts.payMade")} variant="outline" size="sm" />}
        <EntryButton people={people} personName={person.name} kind="gave" label={t("debts.addAnother")} variant="outline" size="sm" />
      </div>
    </div>
  );
}
