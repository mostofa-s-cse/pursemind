import type { Metadata } from "next";
import { WalletIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { AccountCard } from "@/features/accounts/account-card";
import { AccountFormButton } from "@/features/accounts/account-form";
import { HeroCard } from "@/features/dashboard/hero-card";
import { allocation } from "@/lib/data/dashboard-insights";
import { getAccountTotals, getTotalBalanceSeries, listAccounts } from "@/lib/data/accounts";
import { monthEnd, monthStart, today } from "@/lib/dates";
import { sumMoney } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.accounts") };
}

export default async function AccountsPage() {
  const { t, lng } = await getT("finance");
  const [accounts, totals, series] = await Promise.all([
    listAccounts({ includeInactive: true }),
    getAccountTotals(monthStart(), monthEnd()),
    getTotalBalanceSeries(today()),
  ]);
  const active = accounts.filter((a) => a.is_active);
  const archived = accounts.filter((a) => !a.is_active);
  const byType = (type: string) => sumMoney(active.filter((a) => a.type === type).map((a) => a.current_balance));
  const total = sumMoney(active.map((a) => a.current_balance));
  const [bank, wallets, cash, savings] = [byType("bank"), byType("mobile_wallet"), byType("cash"), byType("savings")];

  return (
    <div className="space-y-6">
      <PageHeader title={t("accounts.title")} description={t("accounts.subtitle")} actions={<AccountFormButton />} />

      {active.length > 0 && (
        <HeroCard
          label={t("accounts.totalAvailable")}
          note={t("accounts.accountCount", { count: active.length })}
          total={total}
          netWorth={total}
          owedToMe={0}
          iOwe={0}
          balance30={series}
          allocation={allocation([
            { key: "bank" as const, value: bank },
            { key: "mobile_wallet" as const, value: wallets },
            { key: "cash" as const, value: cash },
            { key: "savings" as const, value: savings },
          ])}
          bank={bank}
          wallets={wallets}
          cash={cash}
          savings={savings}
        />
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
