import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowLeftRightIcon, CoinsIcon, SearchXIcon, Trash2Icon } from "lucide-react";
import { getT } from "@/i18n/server";
import { Amount } from "@/components/shared/amount";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { BrandLogo, isBrand } from "@/components/brand-logo";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/shared/page-header";
import { deleteTransfer } from "@/features/transfers/actions";
import { TransferFilters } from "@/features/transfers/transfer-filters";
import { TransferFormButton } from "@/features/transfers/transfer-form";
import { listAccounts } from "@/lib/data/accounts";
import { pageTransfers, transferTotals } from "@/lib/data/transfers";
import { formatDate, monthEnd, monthStart } from "@/lib/dates";
import { PrivateAmount } from "@/components/shared/private-amount";
import { formatMoney, formatNumber, sumMoney } from "@/lib/money";
import { clampPage } from "@/lib/schemas/pagination";
import { parseSearch, transfersSearchSchema } from "@/lib/schemas/search";
import type { Account, Transfer } from "@/types/domain";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.transfers") };
}

/** A bank, wallet or cash account as a small round-cornered avatar: the wallet's logo, or its icon on its own colour. */
function AccountAvatar({ account }: { account: Account | undefined }) {
  const ring = "ring-2 ring-card";
  if (!account) return <span className={`grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground ${ring}`}>?</span>;
  if (isBrand(account.provider)) return <BrandLogo brand={account.provider} alt="" className={`size-9 ${ring}`} />;
  return (
    <span className={`grid size-9 shrink-0 place-items-center rounded-xl text-white ${ring}`} style={{ background: `linear-gradient(145deg, ${account.color}, color-mix(in oklch, ${account.color} 60%, black))` }}>
      <Icon name={account.icon} className="size-[1.1rem]" />
    </span>
  );
}

/** Neighbouring rows of the same day, so the list reads as days with a total each. */
function byDay(rows: Transfer[]) {
  const days: { date: string; rows: Transfer[] }[] = [];
  for (const r of rows) {
    const last = days[days.length - 1];
    if (last && last.date === r.transfer_date) last.rows.push(r);
    else days.push({ date: r.transfer_date, rows: [r] });
  }
  return days;
}

export default async function TransfersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = parseSearch(transfersSearchSchema, await searchParams);
  const { t, lng } = await getT("finance");
  const filters = { q: sp.q, account: sp.account, from: sp.from, to: sp.to };
  const isFiltered = Boolean(sp.q || sp.account || sp.from || sp.to);
  const [accounts, result, totals] = await Promise.all([
    listAccounts({ includeInactive: true }),
    pageTransfers({ ...filters, page: sp.page, size: sp.size }),
    // The cards show this month until a filter is set, then whatever the filters match.
    transferTotals(isFiltered ? filters : { from: monthStart(), to: monthEnd() }),
  ]);

  // A page past the end (rows deleted, old bookmark) goes to the last page that exists.
  const lastPage = clampPage(sp.page, sp.size, result.total);
  if (result.total > 0 && sp.page !== lastPage) {
    const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => typeof v === "string" || (k === "size" && v !== 25)).map(([k, v]) => [k, String(v)]));
    qs.set("page", String(lastPage));
    redirect(`/transfers?${qs}`);
  }

  const byId = new Map(accounts.map((a) => [a.id, a]));
  const active = accounts.filter((a) => a.is_active);
  const days = byDay(result.rows);

  return (
    <div className="space-y-5">
      <PageHeader title={t("transfers.title")} description={t("transfers.subtitle")} actions={<TransferFormButton accounts={active} locale={lng} />} />

      {active.length < 2 && (
        <p role="status" className="rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
          {t("transfers.needTwo")}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {[
          { key: "moved", label: isFiltered ? t("transfers.moved") : t("transfers.movedThisMonth"), value: totals.moved, Icon: ArrowLeftRightIcon, from: "#4f6ff0", to: "#2c3fa8" },
          { key: "fees", label: isFiltered ? t("transfers.fees") : t("transfers.feesThisMonth"), value: totals.fees, Icon: CoinsIcon, from: "#f0624d", to: "#a62b4a" },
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
            <p className="num font-display mt-5 text-[1.6rem] font-extrabold leading-none tracking-tight sm:text-3xl">
              <PrivateAmount>{formatMoney(value, lng)}</PrivateAmount>
            </p>
          </div>
        ))}
      </div>

      <TransferFilters accounts={accounts} />

      {result.rows.length === 0 ? (
        isFiltered ? (
          <EmptyState icon={<SearchXIcon />} title={t("transfers.noResults")} description={t("transfers.noResultsHint")} />
        ) : (
          <EmptyState icon={<ArrowLeftRightIcon />} title={t("transfers.empty")} description={t("transfers.emptyHint")} />
        )
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border bg-card">
            {days.map((day) => {
              const moved = sumMoney(day.rows.map((r) => Number(r.amount)));
              const fees = sumMoney(day.rows.map((r) => Number(r.fee)));
              return (
                <section key={day.date} aria-label={formatDate(day.date, lng)} className="border-t first:border-t-0">
                  <header className="flex flex-wrap items-baseline justify-between gap-x-3 bg-muted/50 px-3 py-2 text-xs sm:px-4">
                    <h2 className="text-sm font-semibold">{formatDate(day.date, lng)}</h2>
                    <p className="text-muted-foreground">
                      {day.rows.length > 1 && <>{t("transfers.count", { count: day.rows.length, formatted: formatNumber(day.rows.length, lng, 0) })} · </>}
                      <Amount value={moved} locale={lng} hideIcon className="text-xs font-semibold text-foreground" />
                      {fees > 0 && (
                        <>
                          {" · "}
                          {t("transfers.fee")} <Amount value={fees} locale={lng} hideIcon className="text-xs font-medium text-expense" />
                        </>
                      )}
                    </p>
                  </header>
                  <ul className="divide-y">
                    {day.rows.map((tr) => {
                      const from = byId.get(tr.from_account_id);
                      const to = byId.get(tr.to_account_id);
                      return (
                        <li key={tr.id} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
                          <div className="flex shrink-0 items-center">
                            <AccountAvatar account={from} />
                            <span className="-ms-2"><AccountAvatar account={to} /></span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">
                              {from?.name ?? "—"} <span className="text-muted-foreground" aria-label={t("transfers.to")}>→</span> {to?.name ?? "—"}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">{tr.description || "—"}</p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end">
                            <Amount value={tr.amount} locale={lng} className="font-display text-sm font-bold text-chart-3" />
                            {Number(tr.fee) > 0 && (
                              <span className="text-[0.7rem] text-expense">
                                {t("transfers.fee")} <Amount value={tr.fee} locale={lng} hideIcon className="text-[0.7rem] font-medium text-expense" />
                              </span>
                            )}
                          </div>
                          <ConfirmButton
                            label={t("transfers.delete")}
                            title={t("transfers.deleteTitle")}
                            description={t("transfers.deleteBody")}
                            action={deleteTransfer.bind(null, tr.id)}
                            variant="ghost"
                            size="icon-sm"
                            iconOnly
                          >
                            <Trash2Icon className="text-destructive" aria-hidden="true" />
                          </ConfirmButton>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
          <DataTablePagination page={sp.page} size={sp.size} total={result.total} />
        </>
      )}
    </div>
  );
}
