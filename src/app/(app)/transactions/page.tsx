import type { Metadata } from "next";
import { ReceiptTextIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { AddTransactionButton } from "@/features/transactions/add-button";
import { TransactionFilters } from "@/features/transactions/filters";
import { TransactionList } from "@/features/transactions/transaction-list";
import { listAccounts } from "@/lib/data/accounts";
import { listCategories } from "@/lib/data/categories";
import { listTransactions } from "@/lib/data/transactions";
import { formatNumber } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.transactions") };
}

type SP = Record<string, string | undefined>;

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { t, lng } = await getT("finance");
  const [accounts, categories, result] = await Promise.all([
    listAccounts({ includeInactive: true }),
    listCategories(),
    listTransactions({
      q: sp.q,
      account: sp.account,
      category: sp.category,
      type: sp.type,
      from: sp.from,
      to: sp.to,
      sort: sp.sort === "amount" ? "amount" : "date",
      dir: sp.dir === "asc" ? "asc" : "desc",
      page: Number(sp.page) || 1,
    }),
  ]);

  const filtered = ["q", "account", "category", "type", "from", "to"].some((k) => sp[k]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("transactions.title")}
        description={t("transactions.count", { count: result.count, formatted: formatNumber(result.count, lng, 0) })}
        actions={<AddTransactionButton />}
      />
      <TransactionFilters accounts={accounts} categories={categories} locale={lng} />

      {result.rows.length === 0 ? (
        <EmptyState
          icon={<ReceiptTextIcon />}
          title={filtered ? t("transactions.noResults") : t("transactions.empty")}
          description={filtered ? t("transactions.noResultsHint") : t("transactions.emptyHint")}
          action={filtered ? undefined : <AddTransactionButton />}
        />
      ) : (
        <>
          <TransactionList rows={result.rows} locale={lng} />
          <Pagination page={result.page} pageSize={result.pageSize} count={result.count} searchParams={sp} basePath="/transactions" />
        </>
      )}
    </div>
  );
}
