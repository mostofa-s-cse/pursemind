import type { Metadata } from "next";
import { ArrowDownLeftIcon, ArrowUpRightIcon, CalendarClockIcon, RepeatIcon, Trash2Icon } from "lucide-react";
import { getT } from "@/i18n/server";
import { Amount } from "@/components/shared/amount";
import { IconChip } from "@/components/icon";
import { PrivateAmount } from "@/components/shared/private-amount";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { deleteRecurring } from "@/features/recurring/actions";
import { RecurringFormButton, ToggleActiveButton } from "@/features/recurring/recurring-forms";
import { listAccounts } from "@/lib/data/accounts";
import { categoryLabel, listCategories } from "@/lib/data/categories";
import { listRecurring } from "@/lib/data/recurring";
import { daysInclusive, formatDate, today } from "@/lib/dates";
import { formatMoney, formatNumber, sumMoney } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.recurring") };
}

export default async function RecurringPage() {
  const { t, lng } = await getT("finance");
  const [accounts, categories, rules] = await Promise.all([
    listAccounts(),
    listCategories(),
    listRecurring(),
  ]);
  const catById = new Map(categories.map((c) => [c.id, c]));
  const accById = new Map(accounts.map((a) => [a.id, a]));
  const now = today();
  // What the active rules add up to in an average month (a week is 52/12 of a month, a year is 1/12).
  const PER_MONTH = { daily: 30, weekly: 52 / 12, monthly: 1, yearly: 1 / 12 } as const;
  const perMonth = (type: string) =>
    sumMoney((rules ?? []).filter((r) => r.is_active && r.type === type).map((r) => Math.round(Number(r.amount) * (PER_MONTH[r.frequency as keyof typeof PER_MONTH] ?? 1) * 100) / 100));
  const monthlyIn = perMonth("income");
  const monthlyOut = perMonth("expense");

  return (
    <div className="space-y-6">
      <PageHeader title={t("recurring.title")} description={t("recurring.subtitle")} actions={<RecurringFormButton accounts={accounts} categories={categories} locale={lng} />} />

      {!rules?.length ? (
        <EmptyState icon={<RepeatIcon />} title={t("recurring.empty")} description={t("recurring.emptyHint")} action={<RecurringFormButton accounts={accounts} categories={categories} locale={lng} />} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {[
              { key: "in", label: t("recurring.monthlyIn"), value: monthlyIn, Icon: ArrowDownLeftIcon, from: "#1fb584", to: "#0b6b52" },
              { key: "out", label: t("recurring.monthlyOut"), value: monthlyOut, Icon: ArrowUpRightIcon, from: "#f0624d", to: "#a62b4a" },
            ].map(({ key, label, value, Icon: Ic, from, to }) => (
              <div
                key={key}
                className="relative isolate overflow-hidden rounded-[1.4rem] p-4 text-white shadow-[0_12px_22px_-16px_var(--c)] sm:p-5"
                style={{ "--c": from, background: `radial-gradient(110% 90% at 100% 0%, color-mix(in oklch, ${from} 70%, white 16%) 0%, transparent 58%), linear-gradient(150deg, ${from}, ${to})` } as React.CSSProperties}
              >
                <span className="pointer-events-none absolute -end-10 -top-12 -z-10 size-32 rounded-full bg-white/12" aria-hidden="true" />
                <span className="pointer-events-none absolute -bottom-14 -start-8 -z-10 size-32 rounded-full bg-black/10" aria-hidden="true" />
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-white/85">{label}</p>
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/20 ring-1 ring-white/25">
                    <Ic className="size-[1.1rem]" aria-hidden="true" />
                  </span>
                </div>
                <p className="num font-display mt-4 text-[1.6rem] font-extrabold leading-none tracking-tight sm:text-3xl">
                  <PrivateAmount>{formatMoney(value, lng)}</PrivateAmount>
                </p>
              </div>
            ))}
          </div>

          <ul className="grid gap-4 @2xl/main:grid-cols-2">
            {rules.map((r) => {
              const days = daysInclusive(now, r.next_run_date) - 1;
              const soon = r.is_active && days >= 0 && days <= r.remind_days_before;
              const income = r.type === "income";
              const cat = r.category_id ? catById.get(r.category_id) : undefined;
              const when = days < 0 ? t("dashboard.upcoming.overdue") : days === 0 ? t("dashboard.upcoming.today") : days === 1 ? t("dashboard.upcoming.tomorrow") : t("dashboard.upcoming.inDays", { n: formatNumber(days, lng, 0) });
              return (
                <li key={r.id} className={`card-lift space-y-4 rounded-2xl border bg-card p-4 sm:p-5 ${r.is_active ? "" : "opacity-65"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <IconChip name={cat?.icon ?? (income ? "banknote" : "receipt")} color={cat?.color ?? (income ? "#1fb584" : "#e5576f")} className="size-12 rounded-2xl [&_svg]:size-5" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{r.description}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {accById.get(r.account_id)?.name ?? "—"}
                          {cat ? ` · ${categoryLabel(cat, lng)}` : ""}
                        </p>
                      </div>
                    </div>
                    <p className="num font-display shrink-0 text-xl font-extrabold tracking-tight">
                      <Amount value={r.amount} locale={lng} tone={income ? "income" : "expense"} signed className="font-extrabold" />
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/12 px-2.5 py-1 text-primary">
                      <RepeatIcon className="size-3.5" aria-hidden="true" />
                      {t(`recurring.freq.${r.frequency}`)}
                    </span>
                    {r.is_active ? (
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${soon ? "bg-warning/20 text-warning" : "bg-muted text-muted-foreground"}`}>
                        <CalendarClockIcon className="size-3.5" aria-hidden="true" />
                        {t("recurring.next")}: {formatDate(r.next_run_date, lng)} · {when}
                      </span>
                    ) : (
                      <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">{t("recurring.paused")}</span>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-0.5 border-t pt-3">
                    <ToggleActiveButton id={r.id} active={r.is_active} />
                    <RecurringFormButton accounts={accounts} categories={categories} locale={lng} rule={r} />
                    <ConfirmButton label={t("recurring.delete")} action={deleteRecurring.bind(null, r.id)} variant="ghost" size="icon-sm" iconOnly>
                      <Trash2Icon className="text-destructive" aria-hidden="true" />
                    </ConfirmButton>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
