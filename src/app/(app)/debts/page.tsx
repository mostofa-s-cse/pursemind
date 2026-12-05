import type { Metadata } from "next";
import { ArrowDownLeftIcon, ArrowUpRightIcon, HandCoinsIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { PrivateAmount } from "@/components/shared/private-amount";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { DebtsLedger } from "@/features/debts/debts-ledger";
import { EntryButton, type PersonOption } from "@/features/debts/entry-form";
import { buildPeople } from "@/features/debts/people";
import { requireUser } from "@/lib/data/session";
import { formatMoney, sumMoney } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.debts") };
}

export default async function DebtsPage() {
  const { t, lng } = await getT("finance");
  const { supabase } = await requireUser();
  const [{ data: debts }, { data: payments }] = await Promise.all([
    supabase.from("debts").select("*").order("created_at", { ascending: true }),
    supabase.from("debt_payments").select("id, debt_id, amount, payment_date, created_at").order("payment_date", { ascending: true }),
  ]);
  const list = debts ?? [];
  const people = buildPeople(list, payments ?? []);
  const options: PersonOption[] = people.map((p) => ({ key: p.key, name: p.name, balance: p.balance, openLent: p.openLent, openBorrowed: p.openBorrowed }));
  // One figure per person: someone you lent to and borrowed from counts once, as what is left between you.
  const owedToMe = sumMoney(people.filter((p) => p.balance > 0).map((p) => p.balance));
  const iOwe = sumMoney(people.filter((p) => p.balance < 0).map((p) => -p.balance));

  return (
    <div className="space-y-6">
      <PageHeader title={t("debts.title")} description={t("debts.subtitle")} actions={<EntryButton people={options} />} />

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

      {people.length === 0 ? (
        <EmptyState icon={<HandCoinsIcon />} title={t("debts.empty")} description={t("debts.emptyHint")} action={<EntryButton people={options} />} />
      ) : (
        <DebtsLedger people={people} debts={list} />
      )}
    </div>
  );
}
