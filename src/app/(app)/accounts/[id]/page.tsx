import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, ReceiptTextIcon, Trash2Icon } from "lucide-react";
import { getT } from "@/i18n/server";
import { IconChip } from "@/components/icon";
import { Amount } from "@/components/shared/amount";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { TrendArea } from "@/components/charts/trend-area";
import { AccountFormButton } from "@/features/accounts/account-form";
import { ArchiveButton } from "@/features/accounts/archive-button";
import { SensitiveValue } from "@/features/accounts/sensitive-value";
import { deleteAccount } from "@/features/accounts/actions";
import { Panel, StatCard } from "@/features/dashboard/stat-card";
import { TransactionRow } from "@/features/transactions/transaction-row";
import { getAccount, getAccountTotals, getBalanceHistory } from "@/lib/data/accounts";
import { listTransactions } from "@/lib/data/transactions";
import { formatDate, monthEnd, monthStart, shiftDay, today } from "@/lib/dates";
import { ArrowDownLeftIcon, ArrowUpRightIcon } from "lucide-react";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const account = await getAccount(id);
  return { title: account?.name ?? "Account" };
}

export default async function AccountDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await getAccount(id);
  if (!account) notFound();

  const { t, lng } = await getT("finance");
  const { t: tc } = await getT("common");
  const now = today();
  const [totals, history, txs] = await Promise.all([
    getAccountTotals(monthStart(), monthEnd()),
    getBalanceHistory(id, shiftDay(now, -59), now),
    listTransactions({ account: id, pageSize: 15 }),
  ]);
  const month = totals[id] ?? { income: 0, expense: 0 };

  return (
    <div className="space-y-6">
      <Link href="/accounts" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
        {t("accounts.title")}
      </Link>

      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <IconChip name={account.icon} color={account.color} className="size-14" />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{account.name}</h1>
            <p className="text-sm text-muted-foreground">
              {account.provider && account.provider !== "other" ? t(`accounts.providers.${account.provider}`) : t(`accounts.types.${account.type}`)}
              {account.account_last4 && !account.account_number ? ` · •••• ${account.account_last4}` : ""}
              {!account.is_active ? ` · ${t("accounts.archived")}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <AccountFormButton account={account} variant="outline">
            {tc("actions.edit")}
          </AccountFormButton>
          <ArchiveButton id={account.id} active={account.is_active} />
          <ConfirmButton
            label={tc("actions.delete")}
            title={t("accounts.deleteTitle")}
            description={t("accounts.deleteBody")}
            action={deleteAccount.bind(null, account.id)}
            redirectTo="/accounts"
            variant="destructive"
          >
            <Trash2Icon aria-hidden="true" />
          </ConfirmButton>
        </div>
      </header>

      {(account.bank_name || account.account_number || account.account_holder || account.branch_name || account.bank_address || account.card_last4 || account.card_expiry || account.card_type) && (
        <Panel title={t("accounts.detailsTitle")}>
          <dl className="grid gap-x-8 gap-y-4 text-sm @xl/main:grid-cols-2">
            {account.bank_name && <Detail label={t("accounts.bankName")}>{account.bank_name}</Detail>}
            {account.account_number && (
              <Detail label={t("accounts.accountNumber")}>
                <SensitiveValue value={account.account_number} />
              </Detail>
            )}
            {account.account_holder && <Detail label={t("accounts.accountHolder")}>{account.account_holder}</Detail>}
            {account.branch_name && <Detail label={t("accounts.branchName")}>{account.branch_name}</Detail>}
            {account.bank_address && <Detail label={t("accounts.bankAddress")}>{account.bank_address}</Detail>}
            {(account.card_last4 || account.card_type || account.card_expiry) && (
              <Detail label={t("accounts.cardDetails")}>
                <span className="num">
                  {[
                    account.card_type ? t(`accounts.cardTypes.${account.card_type}`) : null,
                    account.card_last4 ? `•••• •••• •••• ${account.card_last4}` : null,
                    account.card_expiry ? `${t("accounts.cardExpiry")} ${account.card_expiry}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </Detail>
            )}
          </dl>
        </Panel>
      )}

      <div className="grid gap-3 @xl/main:grid-cols-3 sm:gap-4">
        <StatCard label={t("accounts.currentBalance")} icon={<ReceiptTextIcon />}>
          <Amount value={account.current_balance} locale={lng} currency={account.currency} className="font-semibold" />
        </StatCard>
        <StatCard label={t("accounts.monthIncome")} tone="income" icon={<ArrowDownLeftIcon />}>
          <Amount value={month.income} locale={lng} tone="income" className="font-semibold" />
        </StatCard>
        <StatCard label={t("accounts.monthExpense")} tone="expense" icon={<ArrowUpRightIcon />}>
          <Amount value={month.expense} locale={lng} tone="expense" className="font-semibold" />
        </StatCard>
      </div>

      <Panel title={t("accounts.balanceHistory")}>
        <TrendArea
          data={history.map((h) => ({ label: formatDate(h.day, lng, "short"), value: h.balance }))}
          locale={lng}
          name={t("accounts.currentBalance")}
          color={account.color}
          tableCaption={t("accounts.balanceHistory")}
          periodLabel={t("dashboard.period")}
        />
      </Panel>

      <Panel
        title={t("accounts.history")}
        action={
          <Link href={`/transactions?account=${account.id}`} className="text-sm font-medium text-primary hover:underline">
            {tc("actions.viewAll")}
          </Link>
        }
      >
        {txs.rows.length === 0 ? (
          <EmptyState className="border-0 py-8" icon={<ReceiptTextIcon />} title={t("transactions.empty")} />
        ) : (
          <ul className="divide-y">
            {txs.rows.map((tx) => (
              <TransactionRow
                key={tx.id}
                tx={tx}
                locale={lng}
                labels={{ transfer: tc("kind.transfer"), adjustment: tc("kind.adjustment"), fallback: t("transactions.untitled") }}
              />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words font-medium">{children}</dd>
    </div>
  );
}
