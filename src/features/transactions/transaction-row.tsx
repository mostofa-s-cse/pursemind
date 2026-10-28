import { ArrowLeftRightIcon, SlidersHorizontalIcon } from "lucide-react";
import { Icon, IconChip } from "@/components/icon";
import { Amount } from "@/components/shared/amount";
import { formatDate } from "@/lib/dates";
import type { TransactionWithRefs } from "@/types/domain";

export function transactionTone(tx: Pick<TransactionWithRefs, "type" | "is_outflow">) {
  if (tx.type === "income") return "income" as const;
  if (tx.type === "expense") return "expense" as const;
  return tx.is_outflow ? ("expense" as const) : ("income" as const);
}

export function TransactionTitle({ tx, locale, fallback }: { tx: TransactionWithRefs; locale: string; fallback: string }) {
  const category = tx.category ? (locale === "bn" && tx.category.name_bn ? tx.category.name_bn : tx.category.name) : null;
  return <>{tx.description || category || fallback}</>;
}

/** Read-only compact row used in lists on the dashboard and account pages. */
export function TransactionRow({
  tx,
  locale,
  labels,
}: {
  tx: TransactionWithRefs;
  locale: string;
  labels: { transfer: string; adjustment: string; fallback: string };
}) {
  const tone = transactionTone(tx);
  const category = tx.category ? (locale === "bn" && tx.category.name_bn ? tx.category.name_bn : tx.category.name) : null;
  const sub = [category ?? (tx.type === "transfer" ? labels.transfer : tx.type === "adjustment" ? labels.adjustment : null), tx.account?.name]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex items-center gap-3 py-3">
      {tx.type === "transfer" ? (
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
          <ArrowLeftRightIcon className="size-[1.1rem]" aria-hidden="true" />
        </span>
      ) : tx.type === "adjustment" ? (
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
          <SlidersHorizontalIcon className="size-[1.1rem]" aria-hidden="true" />
        </span>
      ) : tx.category ? (
        <IconChip name={tx.category.icon} color={tx.category.color} />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
          <Icon name="tag" className="size-[1.1rem]" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          <TransactionTitle tx={tx} locale={locale} fallback={labels.fallback} />
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {sub} · {formatDate(tx.transaction_date, locale, "short")}
        </p>
      </div>
      <Amount value={tx.amount} locale={locale} tone={tone} signed className="text-sm" />
    </li>
  );
}
