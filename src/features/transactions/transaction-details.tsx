"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { ArrowLeftRightIcon, ExternalLinkIcon, FileTextIcon, PencilIcon, SlidersHorizontalIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Icon, IconChip } from "@/components/icon";
import { Amount } from "@/components/shared/amount";
import { Badge } from "@/components/ui/badge";
import { guard } from "@/lib/net/guard";
import { formatDate } from "@/lib/dates";
import { formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { TransactionWithRefs } from "@/types/domain";
import { deleteTransaction, getReceiptUrl } from "./actions";
import { useTransactionForm } from "./transaction-form";

export const toneOf = (tx: Pick<TransactionWithRefs, "type" | "is_outflow">) =>
  tx.type === "income" ? "income" : tx.type === "expense" ? "expense" : tx.is_outflow ? "expense" : "income";

export const primaryCategory = (tx: Pick<TransactionWithRefs, "category" | "splits">) => tx.category ?? tx.splits[0]?.category ?? null;

export const categoryLabel = (c: { name: string; name_bn: string | null } | null, locale: string) =>
  c ? (locale === "bn" && c.name_bn ? c.name_bn : c.name) : null;

export function SplitChip({ tx }: { tx: Pick<TransactionWithRefs, "splits"> }) {
  const { t, i18n } = useT("finance");
  const more = tx.splits.length - 1;
  if (more < 1) return null;
  const formatted = formatNumber(more, i18n.language, 0);
  return (
    <Badge variant="secondary" className="shrink-0">
      <span aria-hidden="true">{t("transactions.splitMore", { count: more, formatted })}</span>
      <span className="sr-only">{t("transactions.splitMoreLabel", { count: more, formatted })}</span>
    </Badge>
  );
}

/** Leading icon for a transaction: category colour chip, or a neutral chip for transfers, adjustments and uncategorised. */
export function TxIcon({ tx, size = "size-10" }: { tx: TransactionWithRefs; size?: string }) {
  const plain = cn("grid shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground", size);
  if (tx.type === "transfer") return <span className={plain}><ArrowLeftRightIcon className="size-[1.1rem]" aria-hidden="true" /></span>;
  if (tx.type === "adjustment") return <span className={plain}><SlidersHorizontalIcon className="size-[1.1rem]" aria-hidden="true" /></span>;
  const category = primaryCategory(tx);
  if (category) return <IconChip name={category.icon} color={category.color} className={size} />;
  return <span className={plain}><Icon name="tag" className="size-[1.1rem]" /></span>;
}

type Preview = { status: "loading" } | { status: "error" } | { status: "ready"; url: string; view: string };

/**
 * The attached receipt, shown in place: an image as a picture, a PDF in a frame. The file is private, so it is fetched
 * through a short-lived signed link; a PDF is read into a blob first because the storage server does not let a browser
 * render it inside a frame.
 */
function ReceiptPreview({ path }: { path: string }) {
  const { t } = useT("finance");
  const isPdf = path.toLowerCase().endsWith(".pdf");
  const [state, setState] = useState<Preview>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    let blobUrl: string | null = null;
    (async () => {
      try {
        const url = await getReceiptUrl(path);
        if (!url) throw new Error("no url");
        if (isPdf) {
          const res = await fetch(url);
          if (!res.ok) throw new Error("fetch");
          blobUrl = URL.createObjectURL(new Blob([await res.blob()], { type: "application/pdf" }));
        }
        if (cancelled) {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          return;
        }
        setState({ status: "ready", url, view: blobUrl ?? url });
      } catch {
        if (!cancelled) setState({ status: "error" });
      }
    })();
    return () => {
      cancelled = true;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [path, isPdf]);

  return (
    <section className="space-y-2" aria-label={t("transactions.receipt")}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
          <FileTextIcon className="size-4 text-muted-foreground" aria-hidden="true" />
          {t("transactions.receipt")}
        </h3>
        {state.status === "ready" && (
          <a
            href={state.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            {t("transactions.openReceipt")}
            <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
          </a>
        )}
      </div>
      {state.status === "loading" && <Skeleton className="h-56 w-full rounded-xl" />}
      {state.status === "error" && <p role="alert" className="rounded-xl bg-muted/60 px-3 py-3 text-sm text-muted-foreground">{t("transactions.receiptUnavailable")}</p>}
      {state.status === "ready" &&
        (isPdf ? (
          <iframe src={state.view} title={t("transactions.receipt")} className="h-80 w-full rounded-xl border bg-white" />
        ) : (
          <a href={state.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border bg-muted/40">
            {/* A private signed link that changes every time: next/image would only get in the way. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={state.url} alt={t("transactions.receipt")} className="max-h-80 w-full object-contain" />
          </a>
        ))}
    </section>
  );
}

/** Everything about one transaction, with its receipt in view, and the way to edit or delete it. */
export function TransactionDetailsDialog({ tx, locale, onClose }: { tx: TransactionWithRefs | null; locale: string; onClose: () => void }) {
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
      const res = await guard(() => deleteTransaction(tx.id));
      if (res.ok) {
        toast.success(tc("state.deleted"));
        close();
        router.refresh();
      } else toast.error(tc(res.error));
    });

  const category = tx ? categoryLabel(primaryCategory(tx), locale) : null;
  const rows: [string, React.ReactNode][] = tx
    ? [
        [t("transactions.type"), tc(`kind.${tx.type}`)],
        ...(tx.splits.length ? [] : ([[t("transactions.account"), tx.account?.name ?? "—"], [t("transactions.category"), category ?? "—"]] as [string, React.ReactNode][])),
        [t("transactions.date"), formatDate(tx.transaction_date, locale, "long")],
        [t("transactions.description"), tx.description || "—"],
        [t("transactions.notes"), tx.notes ? <span className="whitespace-pre-wrap break-words">{tx.notes}</span> : "—"],
        [t("transactions.addedOn"), formatDate(tx.created_at, locale, "long")],
      ]
    : [];

  return (
    <Dialog open={!!tx} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-md">
        {tx && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3 pe-8">
                <TxIcon tx={tx} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base">{tx.description || category || t("transactions.untitled")}</span>
                  <span className="block text-xs font-normal text-muted-foreground">{t("transactions.details")}</span>
                </span>
              </DialogTitle>
              {/* On its own line: a big amount must never squeeze the title or run under the close button. */}
              <p className="num break-all text-3xl font-bold leading-tight tracking-tight">
                <Amount value={tx.amount} locale={locale} tone={toneOf(tx)} signed />
              </p>
              <DialogDescription className="sr-only">{t("transactions.details")}</DialogDescription>
            </DialogHeader>

            <dl className="divide-y text-sm">
              {rows.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-muted-foreground">{k}</dt>
                  <dd className="min-w-0 text-end font-medium">{v}</dd>
                </div>
              ))}
            </dl>

            {tx.splits.length > 0 && (
              <section className="space-y-1" aria-label={t("transactions.splitByCategory")}>
                <h3 className="text-sm font-semibold">{t("transactions.splitLines")}</h3>
                <ul className="divide-y text-sm">
                  {tx.splits.map((line) => (
                    <li key={line.id} className="flex items-center justify-between gap-4 py-2.5">
                      <span className="flex min-w-0 items-center gap-2">
                        {line.category && <IconChip name={line.category.icon} color={line.category.color} className="size-6" />}
                        <span className="min-w-0">
                          <span className="block truncate">{categoryLabel(line.category, locale) ?? t("transactions.uncategorized")}</span>
                          <span className="block truncate text-xs text-muted-foreground">{line.account?.name ?? tx.account?.name ?? "—"}</span>
                        </span>
                      </span>
                      <Amount value={line.amount} locale={locale} tone={toneOf(tx)} className="shrink-0" />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {tx.receipt_url && <ReceiptPreview path={tx.receipt_url} />}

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
          </>
        )}
      </DialogContent>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={tx?.transfer_id ? t("transfers.deleteTitle") : t("transactions.deleteTitle")}
        description={tx?.transfer_id ? t("transactions.deleteTransferBody") : tc("confirm.deleteBody")}
        confirmLabel={tc("actions.delete")}
        pending={pending}
        onConfirm={remove}
      />
    </Dialog>
  );
}
