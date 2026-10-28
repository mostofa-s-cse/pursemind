import type { Metadata } from "next";
import { ArrowLeftRightIcon, ArrowRightIcon, Trash2Icon } from "lucide-react";
import { getT } from "@/i18n/server";
import { Amount } from "@/components/shared/amount";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { deleteTransfer } from "@/features/transfers/actions";
import { TransferFormButton } from "@/features/transfers/transfer-form";
import { listAccounts } from "@/lib/data/accounts";
import { requireUser } from "@/lib/data/session";
import { formatDate } from "@/lib/dates";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.transfers") };
}

export default async function TransfersPage() {
  const { t, lng } = await getT("finance");
  const { supabase } = await requireUser();
  const [accounts, { data: transfers }] = await Promise.all([
    listAccounts({ includeInactive: true }),
    supabase.from("transfers").select("*").order("transfer_date", { ascending: false }).order("created_at", { ascending: false }).limit(100),
  ]);
  const name = new Map(accounts.map((a) => [a.id, a.name]));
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
        <ul className="divide-y rounded-2xl border bg-card">
          {transfers.map((tr) => (
            <li key={tr.id} className="flex items-center gap-3 px-3 py-3 sm:px-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                <ArrowLeftRightIcon className="size-[1.1rem]" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                  <span className="truncate">{name.get(tr.from_account_id) ?? "—"}</span>
                  <ArrowRightIcon className="size-3.5 shrink-0 text-muted-foreground rtl:rotate-180" aria-label={t("transfers.to")} />
                  <span className="truncate">{name.get(tr.to_account_id) ?? "—"}</span>
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {formatDate(tr.transfer_date, lng)}
                  {tr.description ? ` · ${tr.description}` : ""}
                  {Number(tr.fee) > 0 ? ` · ${t("transfers.fee")}: ` : ""}
                  {Number(tr.fee) > 0 && <Amount value={tr.fee} locale={lng} className="text-xs font-normal" />}
                </p>
              </div>
              <Amount value={tr.amount} locale={lng} className="text-sm" />
              <ConfirmButton
                label={t("transfers.delete")}
                title={t("transfers.deleteTitle")}
                description={t("transfers.deleteBody")}
                action={deleteTransfer.bind(null, tr.id)}
                variant="ghost"
                size="icon-sm"
                iconOnly
              >
                <Trash2Icon aria-hidden="true" />
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
