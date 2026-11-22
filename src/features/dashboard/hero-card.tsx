import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react";
import { Sparkline } from "@/components/charts/sparkline";
import { getT } from "@/i18n/server";
import { PrivateAmount } from "@/components/shared/private-amount";
import { formatMoney, formatNumber } from "@/lib/money";
import { formatDeltaPct, pctChange } from "@/lib/data/dashboard-insights";

type Kind = "bank" | "mobile_wallet" | "cash" | "savings";
// Segment colours of the allocation bar; the legend dots use the same ones.
const SEGMENT: Record<Kind, string> = { bank: "#5b7fe0", mobile_wallet: "#d6a84f", savings: "#4fae85", cash: "var(--hero-seg-cash)" };
const ORDER: Kind[] = ["bank", "mobile_wallet", "savings", "cash"];

export async function HeroCard({
  total,
  netWorth,
  owedToMe,
  iOwe,
  label,
  note,
  balance30,
  allocation,
  bank,
  wallets,
  cash,
  savings,
}: {
  total: number;
  netWorth: number;
  owedToMe: number;
  iOwe: number;
  /** Replaces "Total balance" (other pages reuse this card). */
  label?: string;
  /** Replaces the net worth line under the balance. */
  note?: string;
  balance30: { day: string; value: number }[];
  allocation: { key: Kind; value: number; percent: number }[];
  bank: number;
  wallets: number;
  cash: number;
  savings: number;
}) {
  const { t, lng } = await getT("finance");
  const kindLabel: Record<Kind, string> = { bank: t("dashboard.bank"), mobile_wallet: t("dashboard.wallets"), savings: t("dashboard.savingsAccounts"), cash: t("dashboard.cash") };
  const value: Record<Kind, number> = { bank, mobile_wallet: wallets, savings, cash };
  const share = new Map(allocation.map((a) => [a.key, a.percent]));
  const parts = ORDER.filter((k) => (share.get(k) ?? 0) > 0 || value[k] !== 0);

  const series = balance30.map((p) => p.value);
  const change = series.length > 1 ? pctChange(series[series.length - 1], series[0]) : null;
  const up = (change ?? 0) >= 0;
  const hasDebts = owedToMe !== 0 || iOwe !== 0;

  return (
    <section className="@container/hero surface-hero hero-adaptive fade-up relative flex h-full flex-col overflow-hidden rounded-3xl p-5 shadow-lg sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-foreground/70">{label ?? t("dashboard.totalBalance")}</p>
          <p className="num font-display mt-1.5 text-[2.6rem] font-extrabold leading-tight tracking-tight @md/hero:text-5xl @xl/hero:text-6xl">
            <PrivateAmount>{formatMoney(total, lng)}</PrivateAmount>
          </p>
        </div>
        {change !== null && (
          <span className="num mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#1fa77f]/12 px-3 py-1.5 text-xs font-semibold text-[#0b7a5c] ring-1 ring-[#1fa77f]/30 dark:bg-[#3dd6a0]/14 dark:text-[#6fe3b9] dark:ring-[#3dd6a0]/30 @md/hero:text-sm">
            {up ? <ArrowUpRightIcon className="size-3.5" aria-hidden="true" /> : <ArrowDownRightIcon className="size-3.5" aria-hidden="true" />}
            {formatDeltaPct(change, lng)} {t("dashboard.inDays")}
          </span>
        )}
      </div>

      {note ? (
        <p className="mt-3 text-sm text-foreground/60">{note}</p>
      ) : (
        <p className="num mt-3 text-sm text-foreground/60" title={t("dashboard.netWorthHint")}>
          {t("dashboard.netWorth")} <PrivateAmount>{formatMoney(netWorth, lng)}</PrivateAmount>
          {hasDebts && (
            <>
              {" "}{t("dashboard.netWorthAfter")} <PrivateAmount>{formatMoney(owedToMe, lng)}</PrivateAmount> {t("dashboard.netWorthOwedToYou")}{" "}
              <PrivateAmount>{formatMoney(iOwe, lng)}</PrivateAmount> {t("dashboard.netWorthYouOwe")}
            </>
          )}
        </p>
      )}

      {allocation.length > 0 && (
        <div className="mt-5" role="img" aria-label={t("dashboard.allocation")}>
          <div className="flex h-2.5 gap-1 overflow-hidden rounded-full">
            {allocation.map((a) => (
              <span key={a.key} className="bar-grow h-full rounded-full" style={{ width: `${a.percent}%`, background: SEGMENT[a.key] }} />
            ))}
          </div>
        </div>
      )}

      <ul className="mt-3.5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {parts.map((k) => (
          <li key={k} className="flex items-center gap-2 text-foreground/70">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: SEGMENT[k] }} aria-hidden="true" />
            <span>{kindLabel[k]}</span>
            <span className="num font-semibold text-foreground"><PrivateAmount>{formatMoney(value[k], lng)}</PrivateAmount></span>
            {share.has(k) && <span className="num text-foreground/50">{formatNumber(share.get(k) ?? 0, lng, 0)}%</span>}
          </li>
        ))}
      </ul>

      {series.length > 1 && (
        <div className="-mx-5 -mb-5 mt-auto pt-6 sm:-mx-7 sm:-mb-7">
          <Sparkline data={series} color="var(--hero-spark)" height={90} endDot className="h-24 sm:h-28" />
        </div>
      )}
    </section>
  );
}
