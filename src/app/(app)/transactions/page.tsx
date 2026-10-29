import type { Metadata } from "next";
import { ReceiptTextIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { AddTransactionButton } from "@/features/transactions/add-button";
import { TransactionFilters } from "@/features/transactions/filters";
import { TransactionList } from "@/features/transactions/transaction-list";
import { listAccounts } from "@/lib/data/accounts";
import { listCategories } from "@/lib/data/categories";
import { pageTransactions } from "@/lib/data/transactions";
import { clampPage } from "@/lib/schemas/pagination";
import { redirect } from "next/navigation";
import { formatNumber } from "@/lib/money";
import { parseSearch, transactionsSearchSchema } from "@/lib/schemas/search";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.transactions") };
}

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = parseSearch(transactionsSearchSchema, await searchParams);
  const { t, lng } = await getT("finance");
  const [accounts, categories, result] = await Promise.all([
    listAccounts({ includeInactive: true }),
    listCategories(),
    pageTransactions({
      q: sp.q,
      account: sp.account,
      category: sp.category,
      type: sp.type,
      from: sp.from,
      to: sp.to,
      sort: sp.sort,
      dir: sp.dir,
      page: sp.page,
      size: sp.size,
    }),
  ]);

  // A page past the end (rows deleted, old bookmark) goes to the last page that exists.
  const lastPage = clampPage(sp.page, sp.size, result.total);
  if (result.total > 0 && sp.page !== lastPage) {
    const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => typeof v === "string" || (k === "size" && v !== 25)).map(([k, v]) => [k, String(v)]));
    qs.set("page", String(lastPage));
    redirect(`/transactions?${qs}`);
  }

  const filtered = (["q", "account", "category", "type", "from", "to"] as const).some((k) => sp[k]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("transactions.title")}
        description={t("transactions.showing", { count: result.total, formatted: formatNumber(result.total, lng, 0) })}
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
          <DataTablePagination page={sp.page} size={sp.size} total={result.total} />
        </>
      )}
    </div>
  );
}
