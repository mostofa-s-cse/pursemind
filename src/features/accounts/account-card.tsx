import Link from "next/link";
import { getT } from "@/i18n/server";
import { IconChip } from "@/components/icon";
import { Amount } from "@/components/shared/amount";
import type { Account } from "@/types/domain";

export async function AccountCard({
  account,
  income,
  expense,
}: {
  account: Account;
  income: number;
  expense: number;
}) {
  const { t, lng } = await getT("finance");
  const kind = account.provider && account.provider !== "other" ? t(`accounts.providers.${account.provider}`) : t(`accounts.types.${account.type}`);

  return (
    <Link
      href={`/accounts/${account.id}`}
      className="card-lift group block overflow-hidden rounded-2xl border bg-card p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <IconChip name={account.icon} color={account.color} className="size-11" />
          <div className="min-w-0">
            <p className="truncate font-medium">{account.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {kind}
              {account.account_last4 ? ` · •••• ${account.account_last4}` : ""}
            </p>
          </div>
        </div>
        {!account.is_active && (
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[0.65rem] font-medium text-muted-foreground">{t("accounts.archived")}</span>
        )}
      </div>

      <p className="mt-5 text-xs text-muted-foreground">{t("accounts.currentBalance")}</p>
      <p className="mt-0.5 text-2xl font-semibold tracking-tight">
        <Amount value={account.current_balance} locale={lng} currency={account.currency} className="font-semibold" />
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-3 text-xs">
        <div>
          <p className="text-muted-foreground">{t("accounts.monthIncome")}</p>
          <Amount value={income} locale={lng} tone="income" className="text-sm" />
        </div>
        <div>
          <p className="text-muted-foreground">{t("accounts.monthExpense")}</p>
          <Amount value={expense} locale={lng} tone="expense" className="text-sm" />
        </div>
      </div>
      <span className="mt-0 block h-0.5 origin-left scale-x-0 rounded-full transition-transform duration-300 group-hover:scale-x-100" style={{ backgroundColor: account.color }} />
    </Link>
  );
}
