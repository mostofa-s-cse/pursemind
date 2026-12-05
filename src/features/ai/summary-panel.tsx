import Link from "next/link";
import { ArrowDownRightIcon, ArrowUpRightIcon, LightbulbIcon, TrendingUpIcon } from "lucide-react";
import { Amount } from "@/components/shared/amount";
import { amountMark, withAmounts } from "@/components/shared/with-amounts";
import { getT } from "@/i18n/server";
import { formatDate } from "@/lib/dates";
import { requireUser } from "@/lib/data/session";
import { getSummary } from "@/lib/data/summary";
import { SummaryAdvice } from "./summary-advice";
import { formatNumber } from "@/lib/money";
import type { Tip } from "@/lib/summary/compute";
import type { SummaryKind } from "@/lib/summary/period";
import { cn } from "@/lib/utils";

const label = (c: { name: string; nameBn: string | null }, lng: string) => (lng === "bn" && c.nameBn ? c.nameBn : c.name);

/** The last completed week or month, worked out from the user's own transactions: figures, what went up, and what to do. */
export async function SummaryPanel({ kind, canAsk }: { kind: SummaryKind; canAsk: boolean }) {
  const { t, lng } = await getT("ai");
  const { period, summary: s } = await getSummary(kind);
  const adviceKind = kind === "week" ? ("weekly_summary" as const) : ("monthly_summary" as const);
  const { supabase } = await requireUser();
  const { data: advice } = await supabase.from("financial_insights").select("content, created_at").eq("kind", adviceKind).eq("period_start", period.from).maybeSingle();
  const n = (v: number, digits = 0) => formatNumber(v, lng, digits);
  const pct = (v: number) => n(Math.round(Math.abs(v)));

  const tab = (k: SummaryKind) => (
    <Link
      key={k}
      href={k === "week" ? "/ai" : `/ai?summary=${k}`}
      scroll={false}
      aria-current={kind === k ? "page" : undefined}
      className={cn("rounded-full border px-3 py-1.5 text-sm transition-colors", kind === k ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted/60")}
    >
      {t(`summary.${k}`)}
    </Link>
  );

  const change = s.expenseChangePct === null ? null : Math.abs(s.expenseChangePct) < 1 ? "same" : s.expenseChangePct > 0 ? "up" : "down";
  const tipText = (tip: Tip) =>
    withAmounts(
      t(`summary.tips.${tip.key}`, {
        name: tip.name ? label({ name: tip.name, nameBn: tip.nameBn ?? null }, lng) : "",
        percent: tip.percent === undefined ? "" : n(Math.round(tip.percent)),
        a0: amountMark(0),
        a1: amountMark(1),
      }),
      tip.amounts.map((v, i) => <Amount key={i} value={v} locale={lng} hideIcon className="font-semibold" />),
    );

  return (
    <section id="summary" aria-labelledby="summary-title" className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="summary-title" className="font-semibold">{t("summary.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("summary.hint")}</p>
        </div>
        <nav aria-label={t("summary.title")} className="flex gap-1.5">
          {tab("week")}
          {tab("month")}
        </nav>
      </div>

      <p className="text-xs text-muted-foreground">{t("summary.range", { from: formatDate(period.from, lng, "medium"), to: formatDate(period.to, lng, "medium") })}</p>

      {!s.hasData ? (
        <p className="rounded-xl bg-muted/60 px-4 py-6 text-center text-sm text-muted-foreground">{t("summary.noData")}</p>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-xl bg-expense/8 p-3">
              <dt className="text-xs text-muted-foreground">{t("summary.spent")}</dt>
              <dd className="mt-1 text-lg font-semibold"><Amount value={s.expense} locale={lng} tone="expense" className="font-semibold" /></dd>
            </div>
            <div className="rounded-xl bg-income/8 p-3">
              <dt className="text-xs text-muted-foreground">{t("summary.earned")}</dt>
              <dd className="mt-1 text-lg font-semibold"><Amount value={s.income} locale={lng} tone="income" className="font-semibold" /></dd>
            </div>
            <div className="rounded-xl bg-muted/60 p-3">
              <dt className="text-xs text-muted-foreground">{s.net < 0 ? t("summary.overspent") : t("summary.kept")}</dt>
              <dd className="mt-1 text-lg font-semibold"><Amount value={Math.abs(s.net)} locale={lng} tone={s.net < 0 ? "expense" : "income"} className="font-semibold" /></dd>
            </div>
          </dl>

          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {change && (
              <span className="inline-flex items-center gap-1">
                {change === "up" ? <ArrowUpRightIcon className="size-4 text-expense" aria-hidden="true" /> : change === "down" ? <ArrowDownRightIcon className="size-4 text-income" aria-hidden="true" /> : null}
                {t(`summary.change.${kind}.${change}`, { percent: pct(s.expenseChangePct ?? 0) })}
              </span>
            )}
            {s.savingsRate !== null && (
              <span>
                {t("summary.savingsRate")}: <span className="font-medium text-foreground">{n(Math.round(s.savingsRate))}%</span>
              </span>
            )}
          </p>

          {s.top.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-medium">{t("summary.topTitle")}</h3>
              <ul className="space-y-2.5">
                {s.top.map((c) => (
                  <li key={c.name}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate">{label(c, lng)}</span>
                      <Amount value={c.total} locale={lng} hideIcon className="shrink-0 font-semibold" />
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={t("summary.share", { percent: n(Math.round(c.share)) })}>
                      <div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.min(100, c.share)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {s.risers.length > 0 && (
            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                <TrendingUpIcon className="size-4 text-expense" aria-hidden="true" />
                {t("summary.risersTitle")}
              </h3>
              <ul className="space-y-1.5 text-sm">
                {s.risers.map((r) => (
                  <li key={r.name} className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span>{t("summary.riser", { name: label(r, lng), percent: pct(r.percent) })}</span>
                    <span className="text-xs text-muted-foreground">{withAmounts(t("summary.wasBefore", { a0: amountMark(0) }), [<Amount key="a" value={r.prevTotal} locale={lng} hideIcon className="text-xs font-medium" />])}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {s.tips.length > 0 && (
            <div className="rounded-xl bg-primary/6 p-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                <LightbulbIcon className="size-4 text-gold" aria-hidden="true" />
                {t("summary.tipsTitle")}
              </h3>
              <ul className="space-y-2 text-sm">
                {s.tips.map((tip, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    <span>{tipText(tip)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <SummaryAdvice key={`${adviceKind}:${period.from}`} kind={adviceKind} initial={advice ? { content: advice.content, createdAt: advice.created_at } : null} canAsk={canAsk} locale={lng} />
        </>
      )}
    </section>
  );
}
