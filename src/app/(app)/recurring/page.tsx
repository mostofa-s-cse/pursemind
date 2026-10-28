import type { Metadata } from "next";
import { RepeatIcon, Trash2Icon } from "lucide-react";
import { getT } from "@/i18n/server";
import { Amount } from "@/components/shared/amount";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { deleteRecurring } from "@/features/recurring/actions";
import { RecurringFormButton, ToggleActiveButton } from "@/features/recurring/recurring-forms";
import { listAccounts } from "@/lib/data/accounts";
import { categoryLabel, listCategories } from "@/lib/data/categories";
import { requireUser } from "@/lib/data/session";
import { daysInclusive, formatDate, today } from "@/lib/dates";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.recurring") };
}

export default async function RecurringPage() {
  const { t, lng } = await getT("finance");
  const { supabase } = await requireUser();
  const [accounts, categories, { data: rules }] = await Promise.all([
    listAccounts(),
    listCategories(),
    supabase.from("recurring_transactions").select("*").order("is_active", { ascending: false }).order("next_run_date"),
  ]);
  const catById = new Map(categories.map((c) => [c.id, c]));
  const accById = new Map(accounts.map((a) => [a.id, a]));
  const now = today();

  return (
    <div className="space-y-6">
      <PageHeader title={t("recurring.title")} description={t("recurring.subtitle")} actions={<RecurringFormButton accounts={accounts} categories={categories} locale={lng} />} />

      {!rules?.length ? (
        <EmptyState icon={<RepeatIcon />} title={t("recurring.empty")} description={t("recurring.emptyHint")} action={<RecurringFormButton accounts={accounts} categories={categories} locale={lng} />} />
      ) : (
        <ul className="divide-y rounded-2xl border bg-card">
          {rules.map((r) => {
            const days = daysInclusive(now, r.next_run_date) - 1;
            const soon = r.is_active && days >= 0 && days <= r.remind_days_before;
            return (
              <li key={r.id} className={`flex flex-wrap items-center gap-3 px-3 py-3 sm:px-4 ${r.is_active ? "" : "opacity-60"}`}>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{r.description}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {t(`recurring.freq.${r.frequency}`)} · {accById.get(r.account_id)?.name ?? "—"}
                    {r.category_id && catById.get(r.category_id) ? ` · ${categoryLabel(catById.get(r.category_id), lng)}` : ""}
                  </p>
                  <p className={`mt-0.5 text-xs ${soon ? "font-medium text-warning" : "text-muted-foreground"}`}>
                    {r.is_active ? `${t("recurring.next")}: ${formatDate(r.next_run_date, lng)}` : t("recurring.paused")}
                  </p>
                </div>
                <Amount value={r.amount} locale={lng} tone={r.type === "income" ? "income" : "expense"} signed className="text-sm" />
                <div className="flex gap-0.5">
                  <ToggleActiveButton id={r.id} active={r.is_active} />
                  <RecurringFormButton accounts={accounts} categories={categories} locale={lng} rule={r} />
                  <ConfirmButton label={t("recurring.delete")} action={deleteRecurring.bind(null, r.id)} variant="ghost" size="icon-sm" iconOnly>
                    <Trash2Icon aria-hidden="true" />
                  </ConfirmButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
