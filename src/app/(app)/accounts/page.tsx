import type { Metadata } from "next";
import { WalletIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { Amount } from "@/components/shared/amount";
import { PrivateAmount } from "@/components/shared/private-amount";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { AccountCard } from "@/features/accounts/account-card";
import { AccountFormButton } from "@/features/accounts/account-form";
import { getAccountTotals, listAccounts } from "@/lib/data/accounts";
import { monthEnd, monthStart } from "@/lib/dates";
import { sumMoney } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.accounts") };
}

export default async function AccountsPage() {
  const { t, lng } = await getT("finance");
  const [accounts, totals] = await Promise.all([
    listAccounts({ includeInactive: true }),
    getAccountTotals(monthStart(), monthEnd()),
  ]);
  const active = accounts.filter((a) => a.is_active);
  const archived = accounts.filter((a) => !a.is_active);

  return (
    <div className="space-y-6">
      <PageHeader title={t("accounts.title")} description={t("accounts.subtitle")} actions={<AccountFormButton />} />

      {active.length > 0 && (
        <div className="rounded-2xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">{t("accounts.totalAvailable")}</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight">
            <PrivateAmount>
              <Amount value={sumMoney(active.map((a) => a.current_balance))} locale={lng} className="font-semibold" />
            </PrivateAmount>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{t("accounts.accountCount", { count: active.length })}</p>
        </div>
      )}

      {accounts.length === 0 ? (
        <EmptyState icon={<WalletIcon />} title={t("accounts.empty")} description={t("accounts.emptyHint")} action={<AccountFormButton />} />
      ) : (
        <>
          <ul className="grid gap-4 @xl/main:grid-cols-2 @4xl/main:grid-cols-3">
            {active.map((a) => (
              <li key={a.id}>
                <AccountCard account={a} income={totals[a.id]?.income ?? 0} expense={totals[a.id]?.expense ?? 0} />
              </li>
            ))}
          </ul>

          {archived.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-medium text-muted-foreground">{t("accounts.archivedSection")}</h2>
              <ul className="grid gap-4 opacity-80 @xl/main:grid-cols-2 @4xl/main:grid-cols-3">
                {archived.map((a) => (
                  <li key={a.id}>
                    <AccountCard account={a} income={totals[a.id]?.income ?? 0} expense={totals[a.id]?.expense ?? 0} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
