import type { Metadata } from "next";
import { ArrowDownLeftIcon, ArrowUpRightIcon, CheckCircle2Icon, HandCoinsIcon, Trash2Icon } from "lucide-react";
import { getT } from "@/i18n/server";
import { Amount } from "@/components/shared/amount";
import { PrivateAmount } from "@/components/shared/private-amount";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { deleteDebt } from "@/features/debts/actions";
import { DebtFormButton, PaymentButton } from "@/features/debts/debt-forms";
import { requireUser } from "@/lib/data/session";
import { formatDate, today } from "@/lib/dates";
import { formatMoney, percentOf, subMoney, sumMoney } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.debts") };
}

export default async function DebtsPage() {
  const { t, lng } = await getT("finance");
  const { supabase } = await requireUser();
  const { data: debts } = await supabase.from("debts").select("*").order("is_settled").order("due_date", { ascending: true, nullsFirst: false });
  const list = debts ?? [];
  const open = list.filter((d) => !d.is_settled);
  const remaining = (d: (typeof list)[number]) => subMoney(d.principal, d.paid_amount);
  const owedToMe = sumMoney(open.filter((d) => d.direction === "lent").map(remaining));
  const iOwe = sumMoney(open.filter((d) => d.direction === "borrowed").map(remaining));

  return (
    <div className="space-y-6">
      <PageHeader title={t("debts.title")} description={t("debts.subtitle")} actions={<DebtFormButton />} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {[
          { key: "owed", label: t("debts.owedToMe"), value: owedToMe, Icon: ArrowDownLeftIcon, from: "#1fb584", to: "#0b6b52" },
          { key: "owe", label: t("debts.iOwe"), value: iOwe, Icon: ArrowUpRightIcon, from: "#f0624d", to: "#a62b4a" },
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

      {list.length === 0 ? (
        <EmptyState icon={<HandCoinsIcon />} title={t("debts.empty")} description={t("debts.emptyHint")} action={<DebtFormButton />} />
      ) : (
        <ul className="grid gap-4 @2xl/main:grid-cols-2">
          {list.map((d) => {
            const overdue = !d.is_settled && d.due_date && d.due_date < today();
            const pct = percentOf(d.paid_amount, d.principal);
            const lent = d.direction === "lent";
            const accent = lent ? "#1fb584" : "#e5576f";
            const initial = Array.from(d.person_name.trim())[0]?.toUpperCase() ?? "?";
            return (
              <li key={d.id} className={`card-lift space-y-4 rounded-2xl border bg-card p-4 sm:p-5 ${d.is_settled ? "opacity-80" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="grid size-12 shrink-0 place-items-center rounded-2xl font-display text-lg font-extrabold text-white shadow-sm"
                      style={{ background: `linear-gradient(145deg, ${accent}, color-mix(in oklch, ${accent} 60%, black))` }}
                      aria-hidden="true"
                    >
                      {initial}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{d.person_name}</p>
                      <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[0.7rem] font-semibold ${lent ? "bg-income/14 text-income" : "bg-expense/12 text-expense"}`}>
                        {lent ? t("debts.theyOweYou") : t("debts.youOweThem")}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <DebtFormButton debt={d} edit />
                    <ConfirmButton label={t("debts.delete")} action={deleteDebt.bind(null, d.id)} variant="ghost" size="icon-sm" iconOnly>
                      <Trash2Icon className="text-destructive" aria-hidden="true" />
                    </ConfirmButton>
                  </div>
                </div>

                <div>
                  <div className="flex items-end justify-between gap-3">
                    <p className="font-display text-2xl font-extrabold tracking-tight">
                      <Amount value={remaining(d)} locale={lng} tone={d.is_settled ? "neutral" : lent ? "income" : "expense"} className="font-extrabold" />
                    </p>
                    {d.is_settled ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-income/14 px-2 py-0.5 text-xs font-semibold text-income">
                        <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
                        {t("debts.settled")}
                      </span>
                    ) : (
                      <p className="pb-1 text-xs text-muted-foreground">{t("debts.remaining")}</p>
                    )}
                  </div>
                  <div
                    role="progressbar"
                    aria-label={d.person_name}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(Math.round(pct), 100)}
                    className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted"
                  >
                    <div className="bar-grow h-full rounded-full" style={{ width: `${Math.min(pct, 100)}%`, background: `linear-gradient(90deg, ${accent}, color-mix(in oklch, ${accent} 70%, white))` }} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                    <span>
                      {t("debts.paid")}: <Amount value={d.paid_amount} locale={lng} className="text-xs font-semibold text-foreground" /> / <Amount value={d.principal} locale={lng} className="text-xs font-normal" />
                    </span>
                    {d.due_date && (
                      <span className={`rounded-full px-2 py-0.5 font-medium ${overdue ? "bg-expense/12 text-expense" : ""}`}>
                        {overdue ? t("debts.overdue") : t("debts.due")} {formatDate(d.due_date, lng)}
                      </span>
                    )}
                  </div>
                </div>

                {!d.is_settled && <PaymentButton debt={d} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
