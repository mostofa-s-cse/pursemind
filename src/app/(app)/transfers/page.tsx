import type { Metadata } from "next";
import { ArrowLeftRightIcon, ArrowRightIcon, CoinsIcon, Trash2Icon } from "lucide-react";
import { getT } from "@/i18n/server";
import { Amount } from "@/components/shared/amount";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { BrandLogo, isBrand } from "@/components/brand-logo";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/shared/page-header";
import { deleteTransfer } from "@/features/transfers/actions";
import { TransferFormButton } from "@/features/transfers/transfer-form";
import { listAccounts } from "@/lib/data/accounts";
import { listTransfers } from "@/lib/data/transfers";
import { formatDate, monthEnd, monthStart } from "@/lib/dates";
import { PrivateAmount } from "@/components/shared/private-amount";
import { formatMoney, sumMoney } from "@/lib/money";
import type { Account } from "@/types/domain";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.transfers") };
}

/** A bank, wallet or cash account as a round-cornered avatar: the wallet's logo, or its icon on its own colour. */
function AccountAvatar({ account }: { account: Account | undefined }) {
  if (!account) return <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">?</span>;
  if (isBrand(account.provider)) return <BrandLogo brand={account.provider} alt="" className="size-11" />;
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-xl text-white shadow-sm" style={{ background: `linear-gradient(145deg, ${account.color}, color-mix(in oklch, ${account.color} 60%, black))` }}>
      <Icon name={account.icon} className="size-5" />
    </span>
  );
}

export default async function TransfersPage() {
  const { t, lng } = await getT("finance");
  const [accounts, transfers] = await Promise.all([
    listAccounts({ includeInactive: true }),
    listTransfers(100),
  ]);
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const thisMonth = (transfers ?? []).filter((x) => x.transfer_date >= monthStart() && x.transfer_date <= monthEnd());
  const moved = sumMoney(thisMonth.map((x) => Number(x.amount)));
  const fees = sumMoney(thisMonth.map((x) => Number(x.fee)));
  const active = accounts.filter((a) => a.is_active);

  return (
    <div className="space-y-5">
      <PageHeader title={t("transfers.title")} description={t("transfers.subtitle")} actions={<TransferFormButton accounts={active} locale={lng} />} />

      {active.length < 2 && (
        <p role="status" className="rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
          {t("transfers.needTwo")}
        </p>
      )}

      {!transfers?.length ? (
        <EmptyState icon={<ArrowLeftRightIcon />} title={t("transfers.empty")} description={t("transfers.emptyHint")} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {[
              { key: "moved", label: t("transfers.movedThisMonth"), value: moved, Icon: ArrowLeftRightIcon, from: "#4f6ff0", to: "#2c3fa8" },
              { key: "fees", label: t("transfers.feesThisMonth"), value: fees, Icon: CoinsIcon, from: "#f0624d", to: "#a62b4a" },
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

          <ul className="space-y-3">
            {transfers.map((tr) => {
              const from = byId.get(tr.from_account_id);
              const to = byId.get(tr.to_account_id);
              return (
                <li key={tr.id} className="card-lift rounded-2xl border bg-card p-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-3 sm:flex-nowrap">
                    <div className="flex shrink-0 items-center gap-2">
                      <AccountAvatar account={from} />
                      <span className="grid size-6 place-items-center rounded-full bg-chart-3/15 text-chart-3">
                        <ArrowRightIcon className="size-3.5 rtl:rotate-180" aria-label={t("transfers.to")} />
                      </span>
                      <AccountAvatar account={to} />
                    </div>
                    <div className="order-last min-w-0 basis-full sm:order-none sm:basis-auto sm:flex-1">
                      <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                        <span className="truncate">{from?.name ?? "—"}</span>
                        <span className="text-muted-foreground" aria-hidden="true">→</span>
                        <span className="truncate">{to?.name ?? "—"}</span>
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatDate(tr.transfer_date, lng)}
                        {tr.description ? ` · ${tr.description}` : ""}
                      </p>
                    </div>
                    <div className="ms-auto flex shrink-0 flex-col items-end gap-1 sm:ms-0">
                      <Amount value={tr.amount} locale={lng} className="font-display text-lg font-bold text-chart-3" />
                      {Number(tr.fee) > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-expense/12 px-2 py-0.5 text-[0.7rem] font-medium text-expense">
                          {t("transfers.fee")}: <Amount value={tr.fee} locale={lng} className="text-[0.7rem] font-medium text-expense" />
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
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
