"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { ArrowLeftRightIcon, EyeIcon, Loader2Icon, PaperclipIcon, PencilIcon, SlidersHorizontalIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Icon, IconChip } from "@/components/icon";
import { Amount } from "@/components/shared/amount";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { TransactionWithRefs } from "@/types/domain";
import { deleteTransaction, getReceiptUrl } from "./actions";
import { useTransactionForm } from "./transaction-form";

const toneOf = (tx: TransactionWithRefs) =>
  tx.type === "income" ? "income" : tx.type === "expense" ? "expense" : tx.is_outflow ? "expense" : "income";

/** Leading icon for a row: category color chip, or a neutral chip for transfers, adjustments and uncategorized. */
function TxIcon({ tx, size = "size-10" }: { tx: TransactionWithRefs; size?: string }) {
  const plain = cn("grid shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground", size);
  if (tx.type === "transfer") return <span className={plain}><ArrowLeftRightIcon className="size-[1.1rem]" aria-hidden="true" /></span>;
  if (tx.type === "adjustment") return <span className={plain}><SlidersHorizontalIcon className="size-[1.1rem]" aria-hidden="true" /></span>;
  if (tx.category) return <IconChip name={tx.category.icon} color={tx.category.color} className={size} />;
  return <span className={plain}><Icon name="tag" className="size-[1.1rem]" /></span>;
}

export function TransactionList({ rows, locale }: { rows: TransactionWithRefs[]; locale: string }) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const [selected, setSelected] = useState<TransactionWithRefs | null>(null);
  const categoryName = (tx: TransactionWithRefs) =>
    tx.category ? (locale === "bn" && tx.category.name_bn ? tx.category.name_bn : tx.category.name) : null;

  return (
    <>
      {/* Phones and narrow content: tappable cards. */}
      <ul className="divide-y rounded-2xl border bg-card @3xl/main:hidden">
        {rows.map((tx) => {
          const cat = categoryName(tx);
          return (
            <li key={tx.id}>
              <button
                type="button"
                onClick={() => setSelected(tx)}
                className="flex w-full items-center gap-3 px-3 py-3 text-start transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 sm:px-4"
              >
                <TxIcon tx={tx} />

                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                    <span className="truncate">{tx.description || cat || t("transactions.untitled")}</span>
                    {tx.receipt_url && <PaperclipIcon className="size-3.5 shrink-0 text-muted-foreground" aria-label={t("transactions.receiptAttached")} />}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[cat ?? tc(`kind.${tx.type}`), tx.account?.name].filter(Boolean).join(" · ")}
                  </p>
                </div>

                <div className="text-end">
                  <Amount value={tx.amount} locale={locale} tone={toneOf(tx)} signed className="text-sm" />
                  <p className="text-xs text-muted-foreground">{formatDate(tx.transaction_date, locale, "short")}</p>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      {/* Wide content: shadcn data table. Clicking a row opens the same details dialog. */}
      <div className="hidden overflow-hidden rounded-2xl border bg-card @3xl/main:block">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-28 ps-4">{t("transactions.date")}</TableHead>
              <TableHead>{t("transactions.description")}</TableHead>
              <TableHead>{t("transactions.category")}</TableHead>
              <TableHead>{t("transactions.account")}</TableHead>
              <TableHead className="pe-4 text-end">{t("transactions.amount")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((tx) => {
              const cat = categoryName(tx);
              return (
                <TableRow
                  key={tx.id}
                  tabIndex={0}
                  onClick={() => setSelected(tx)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSelected(tx))}
                  className="cursor-pointer outline-none focus-visible:bg-muted/50"
                >
                  <TableCell className="ps-4 whitespace-nowrap text-muted-foreground">{formatDate(tx.transaction_date, locale, "short")}</TableCell>
                  <TableCell className="max-w-0 w-[40%]">
                    <span className="flex items-center gap-3">
                      <TxIcon tx={tx} size="size-8" />
                      <span className="truncate font-medium">{tx.description || cat || t("transactions.untitled")}</span>
                      {tx.receipt_url && <PaperclipIcon className="size-3.5 shrink-0 text-muted-foreground" aria-label={t("transactions.receiptAttached")} />}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{cat ?? tc(`kind.${tx.type}`)}</TableCell>
                  <TableCell className="text-muted-foreground">{tx.account?.name ?? "—"}</TableCell>
                  <TableCell className="pe-4 text-end">
                    <Amount value={tx.amount} locale={locale} tone={toneOf(tx)} signed className="text-sm font-semibold" />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <DetailDialog tx={selected} locale={locale} onClose={() => setSelected(null)} />
    </>
  );
}

function DetailDialog({ tx, locale, onClose }: { tx: TransactionWithRefs | null; locale: string; onClose: () => void }) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const router = useRouter();
  const { openEdit } = useTransactionForm();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  const close = () => {
    setConfirming(false);
    onClose();
  };

  const remove = () =>
    startTransition(async () => {
      if (!tx) return;
      const res = await deleteTransaction(tx.id);
      if (res.ok) {
        toast.success(tc("state.deleted"));
        close();
        router.refresh();
      } else toast.error(tc(res.error));
    });

  const viewReceipt = async () => {
    if (!tx?.receipt_url) return;
    const url = await getReceiptUrl(tx.receipt_url);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
    else toast.error(tc("errors.generic"));
  };

  const rows: [string, React.ReactNode][] = tx
    ? [
        [t("transactions.type"), tc(`kind.${tx.type}`)],
        [t("transactions.account"), tx.account?.name ?? "—"],
        [t("transactions.category"), tx.category ? (locale === "bn" && tx.category.name_bn ? tx.category.name_bn : tx.category.name) : "—"],
        [t("transactions.date"), formatDate(tx.transaction_date, locale, "long")],
        [t("transactions.description"), tx.description || "—"],
        [t("transactions.notes"), tx.notes || "—"],
      ]
    : [];

  return (
    <Dialog open={!!tx} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-md">
        {tx && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-baseline justify-between gap-3">
                <span>{t("transactions.details")}</span>
                <Amount value={tx.amount} locale={locale} tone={toneOf(tx)} signed className="text-lg" />
              </DialogTitle>
              <DialogDescription className="sr-only">{t("transactions.details")}</DialogDescription>
            </DialogHeader>

            <dl className="divide-y text-sm">
              {rows.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="text-end font-medium">{v}</dd>
                </div>
              ))}
            </dl>

            {tx.receipt_url && (
              <Button variant="outline" size="lg" onClick={viewReceipt}>
                <EyeIcon aria-hidden="true" />
                {t("transactions.viewReceipt")}
              </Button>
            )}

            {confirming ? (
              <div role="alert" className="space-y-3 rounded-xl bg-destructive/10 p-3 text-sm">
                <p>{tx.transfer_id ? t("transactions.deleteTransferBody") : tc("confirm.deleteBody")}</p>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" size="lg" onClick={() => setConfirming(false)}>
                    {tc("actions.cancel")}
                  </Button>
                  <Button variant="destructive" size="lg" disabled={pending} onClick={remove}>
                    {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
                    {tc("actions.delete")}
                  </Button>
                </div>
              </div>
            ) : (
              <DialogFooter className={cn(tx.transfer_id && "sm:justify-end")}>
                <Button variant="destructive" size="lg" onClick={() => setConfirming(true)}>
                  <Trash2Icon aria-hidden="true" />
                  {tc("actions.delete")}
                </Button>
                {!tx.transfer_id && (
                  <Button
                    size="lg"
                    onClick={() => {
                      const row = tx;
                      close();
                      openEdit(row);
                    }}
                  >
                    <PencilIcon aria-hidden="true" />
                    {tc("actions.edit")}
                  </Button>
                )}
              </DialogFooter>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
