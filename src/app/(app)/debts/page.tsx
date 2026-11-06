import type { Metadata } from "next";
import { HandCoinsIcon, Trash2Icon } from "lucide-react";
import { getT } from "@/i18n/server";
import { Amount } from "@/components/shared/amount";
import { BudgetBar } from "@/components/shared/budget-bar";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { deleteDebt } from "@/features/debts/actions";
import { DebtFormButton, PaymentButton } from "@/features/debts/debt-forms";
import { listAccounts } from "@/lib/data/accounts";
import { requireUser } from "@/lib/data/session";
import { formatDate, today } from "@/lib/dates";
import { percentOf, subMoney, sumMoney } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.debts") };
}

export default async function DebtsPage() {
  const { t, lng } = await getT("finance");
  const { supabase } = await requireUser();
  const [accounts, { data: debts }] = await Promise.all([
    listAccounts(),
    supabase.from("debts").select("*").order("is_settled").order("due_date", { ascending: true, nullsFirst: false }),
  ]);
  const list = debts ?? [];
  const open = list.filter((d) => !d.is_settled);
  const remaining = (d: (typeof list)[number]) => subMoney(d.principal, d.paid_amount);
  const owedToMe = sumMoney(open.filter((d) => d.direction === "lent").map(remaining));
  const iOwe = sumMoney(open.filter((d) => d.direction === "borrowed").map(remaining));

  return (
    <div className="space-y-6">
      <PageHeader title={t("debts.title")} description={t("debts.subtitle")} actions={<DebtFormButton accounts={accounts} />} />

      <div className="grid gap-3 @xl/main:grid-cols-2 sm:gap-4">
        <div className="rounded-2xl border bg-card p-4 sm:p-5">
          <p className="text-sm text-muted-foreground">{t("debts.owedToMe")}</p>
          <p className="mt-1.5 text-2xl font-semibold"><Amount value={owedToMe} locale={lng} tone="income" className="font-semibold" /></p>
        </div>
        <div className="rounded-2xl border bg-card p-4 sm:p-5">
          <p className="text-sm text-muted-foreground">{t("debts.iOwe")}</p>
          <p className="mt-1.5 text-2xl font-semibold"><Amount value={iOwe} locale={lng} tone="expense" className="font-semibold" /></p>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={<HandCoinsIcon />} title={t("debts.empty")} description={t("debts.emptyHint")} action={<DebtFormButton accounts={accounts} />} />
      ) : (
        <ul className="grid gap-4 @2xl/main:grid-cols-2">
          {list.map((d) => {
            const overdue = !d.is_settled && d.due_date && d.due_date < today();
            const pct = percentOf(d.paid_amount, d.principal);
            return (
              <li key={d.id} className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{d.person_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {d.direction === "lent" ? t("debts.theyOweYou") : t("debts.youOweThem")}
                      {d.due_date && (
                        <span className={overdue ? "font-medium text-expense" : ""}>
                          {" · "}{overdue ? t("debts.overdue") : t("debts.due")} {formatDate(d.due_date, lng)}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <DebtFormButton debt={d} edit />
                    <ConfirmButton label={t("debts.delete")} action={deleteDebt.bind(null, d.id)} variant="ghost" size="icon-sm" iconOnly>
                      <Trash2Icon aria-hidden="true" />
                    </ConfirmButton>
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between">
                    <p className="text-xl font-semibold">
                      <Amount value={remaining(d)} locale={lng} tone={d.is_settled ? "neutral" : d.direction === "lent" ? "income" : "expense"} className="font-semibold" />
                    </p>
                    <p className="text-xs text-muted-foreground">{d.is_settled ? t("debts.settled") : t("debts.remaining")}</p>
                  </div>
                  <BudgetBar className="mt-2" percent={pct} status="ok" label={d.person_name} />
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t("debts.paid")}: <Amount value={d.paid_amount} locale={lng} className="font-normal" /> / <Amount value={d.principal} locale={lng} className="font-normal" />
                  </p>
                </div>

                {!d.is_settled && <PaymentButton debt={d} accounts={accounts} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
