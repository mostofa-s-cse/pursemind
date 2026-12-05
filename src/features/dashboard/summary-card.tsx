import Link from "next/link";
import { ArrowDownRightIcon, ArrowUpRightIcon, LightbulbIcon } from "lucide-react";
import { Amount } from "@/components/shared/amount";
import { amountMark, withAmounts } from "@/components/shared/with-amounts";
import { getT } from "@/i18n/server";
import { getSummary } from "@/lib/data/summary";
import { formatNumber } from "@/lib/money";
import type { SummaryKind } from "@/lib/summary/period";
import { Panel } from "./stat-card";

/** Last week and last month at a glance, worked out from the user's own transactions, with the first thing worth doing. */
export async function SummaryCard() {
  const { t, lng } = await getT("ai");
  const [week, month] = await Promise.all([getSummary("week"), getSummary("month")]);
  const tip = week.summary.tips[0] ?? month.summary.tips[0];
  const tipOf = week.summary.tips[0] ? week.summary : month.summary;
  const n = (v: number) => formatNumber(Math.round(Math.abs(v)), lng, 0);

  const row = (kind: SummaryKind, s: typeof week.summary) => {
    const change = s.expenseChangePct;
    const dir = change === null || Math.abs(change) < 1 ? null : change > 0 ? "up" : "down";
    return (
      <Link key={kind} href={kind === "week" ? "/ai#summary" : "/ai?summary=month#summary"} className="press flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-3 py-2.5 transition-colors hover:bg-muted">
        <span className="min-w-0">
          <span className="block text-xs text-muted-foreground">{t(`summary.${kind}`)}</span>
          {s.hasData ? (
            <span className="block text-sm">
              {t("summary.spent")} <Amount value={s.expense} locale={lng} tone="expense" hideIcon className="font-semibold" />
            </span>
          ) : (
            <span className="block text-sm text-muted-foreground">{t("summary.noData")}</span>
          )}
        </span>
        {s.hasData && dir && change !== null && (
          <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium" style={{ color: dir === "up" ? "var(--expense)" : "var(--income)" }}>
            {dir === "up" ? <ArrowUpRightIcon className="size-3.5" aria-hidden="true" /> : <ArrowDownRightIcon className="size-3.5" aria-hidden="true" />}
            {n(change)}%
          </span>
        )}
      </Link>
    );
  };

  return (
    <Panel title={t("summary.title")} className="h-full" action={<Link href="/ai#summary" className="text-sm font-medium text-primary hover:underline">{t("summary.open")}</Link>}>
      <div className="space-y-2">
        {row("week", week.summary)}
        {row("month", month.summary)}
        {tip && (
          <p className="flex gap-2 pt-1 text-sm">
            <LightbulbIcon className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
            <span>
              {withAmounts(
                t(`summary.tips.${tip.key}`, {
                  name: tip.name ? (lng === "bn" && tip.nameBn ? tip.nameBn : tip.name) : "",
                  percent: tip.percent === undefined ? "" : formatNumber(Math.round(tip.percent), lng, 0),
                  a0: amountMark(0),
                  a1: amountMark(1),
                }),
                tip.amounts.map((v, i) => <Amount key={i} value={v} locale={lng} hideIcon className="font-semibold" />),
              )}
              <span className="sr-only"> ({t(`summary.${tipOf.kind}`)})</span>
            </span>
          </p>
        )}
      </div>
    </Panel>
  );
}
