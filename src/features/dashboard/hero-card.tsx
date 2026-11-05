import Link from "next/link";
import { ArrowDownRightIcon, ArrowRightIcon, ArrowUpRightIcon, BanknoteIcon, LandmarkIcon, SmartphoneIcon, VaultIcon } from "lucide-react";
import { BrandLogo, isBrand } from "@/components/brand-logo";
import { Sparkline } from "@/components/charts/sparkline";
import { Icon } from "@/components/icon";
import { getT } from "@/i18n/server";
import { PrivateAmount } from "@/components/shared/private-amount";
import { formatMoney, formatNumber } from "@/lib/money";
import { formatDeltaPct, pctChange } from "@/lib/data/dashboard-insights";

type Kind = "bank" | "mobile_wallet" | "cash" | "savings";
const ICON = { bank: LandmarkIcon, mobile_wallet: SmartphoneIcon, cash: BanknoteIcon, savings: VaultIcon } as const;
// Segment colours of the allocation bar; the legend below uses the same ones.
const SEGMENT: Record<Kind, string> = { bank: "var(--chart-3)", mobile_wallet: "var(--gold)", cash: "var(--chart-1)", savings: "oklch(0.97 0.01 95 / 0.85)" };

export async function HeroCard({
  total,
  netWorth,
  balance30,
  allocation,
  bank,
  wallets,
  cash,
  savings,
  accounts = [],
}: {
  total: number;
  netWorth: number;
  balance30: { day: string; value: number }[];
  allocation: { key: Kind; value: number; percent: number }[];
  bank: number;
  wallets: number;
  cash: number;
  savings: number;
  accounts?: { id: string; name: string; provider: string | null; icon: string; color: string; is_active: boolean }[];
}) {
  const { t, lng } = await getT("finance");
  const parts: { key: Kind; label: string; value: number }[] = [
    { key: "bank", label: t("dashboard.bank"), value: bank },
    { key: "mobile_wallet", label: t("dashboard.wallets"), value: wallets },
    { key: "cash", label: t("dashboard.cash"), value: cash },
    { key: "savings", label: t("dashboard.savingsAccounts"), value: savings },
  ];
  const share = new Map(allocation.map((a) => [a.key, a.percent]));

  const series = balance30.map((p) => p.value);
  const change = series.length > 1 ? pctChange(series[series.length - 1], series[0]) : null;
  const up = (change ?? 0) >= 0;
  const active = accounts.filter((a) => a.is_active);

  return (
    <section className="@container/hero surface-hero fade-up relative flex h-full flex-col overflow-hidden rounded-3xl p-5 shadow-lg sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-white/70">{t("dashboard.totalBalance")}</p>
          <p className="num mt-1.5 text-[2.5rem] font-bold leading-tight tracking-tight @md/hero:text-4xl @md/hero:font-semibold @xl/hero:text-5xl">
            <PrivateAmount>{formatMoney(total, lng)}</PrivateAmount>
          </p>
        </div>
        {change !== null && (
          <span className="num mt-1 inline-flex shrink-0 items-center gap-1 rounded-full bg-white/14 px-2.5 py-1 text-xs font-semibold ring-1 ring-white/15 backdrop-blur-sm">
            {up ? <ArrowUpRightIcon className="size-3.5" aria-hidden="true" /> : <ArrowDownRightIcon className="size-3.5" aria-hidden="true" />}
            {formatDeltaPct(change, lng)}
            <span className="font-normal text-white/65">· {t("dashboard.balanceTrend")}</span>
          </span>
        )}
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-white/55">
        <span>{t("dashboard.acrossAccounts")}</span>
        {netWorth !== total && (
          <span title={t("dashboard.netWorthHint")} className="num">
            {t("dashboard.netWorth")}: <PrivateAmount>{formatMoney(netWorth, lng)}</PrivateAmount>
          </span>
        )}
      </p>

      {series.length > 1 && (
        <div className="-mx-5 mt-4 h-16 sm:-mx-7 sm:h-20">
          <Sparkline data={series} color="oklch(0.97 0.02 95)" height={80} className="h-full opacity-90" />
        </div>
      )}

      {allocation.length > 0 && (
        <div className="mt-5" role="img" aria-label={t("dashboard.allocation")}>
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-white/10">
            {allocation.map((a) => (
              <span key={a.key} className="bar-grow h-full first:rounded-s-full last:rounded-e-full" style={{ width: `${a.percent}%`, background: SEGMENT[a.key] }} />
            ))}
          </div>
        </div>
      )}

      <ul className="mt-3 grid grid-cols-2 gap-2.5 @xl/hero:grid-cols-4">
        {parts.map(({ key, label, value }) => {
          const ChipIcon = ICON[key];
          return (
            <li key={key} className="rounded-2xl bg-white/8 p-3 ring-1 ring-white/10 backdrop-blur-sm">
              <p className="flex items-center justify-between gap-1 text-xs text-white/65">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: SEGMENT[key] }} aria-hidden="true" />
                  <ChipIcon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </span>
                {share.has(key) && <span className="num shrink-0 text-[0.65rem] text-white/55">{formatNumber(share.get(key) ?? 0, lng, 0)}%</span>}
              </p>
              <p className="num mt-1 truncate text-base font-semibold"><PrivateAmount>{formatMoney(value, lng)}</PrivateAmount></p>
            </li>
          );
        })}
      </ul>

      {/* The user's own accounts at a glance (real wallet logos), with the way in to manage them. */}
      <div className="mt-auto flex items-center justify-between gap-3 pt-5">
        <ul className="flex shrink-0 flex-wrap gap-1.5 max-sm:flex-nowrap" aria-label={t("dashboard.acrossAccounts")}>
          {active.slice(0, 6).map((a, i) => (
            <li key={a.id} title={a.name} className={`rounded-[0.7rem] ring-1 ring-white/15 ${i >= 2 ? "max-sm:hidden" : ""}`}>
              {isBrand(a.provider) ? (
                <BrandLogo brand={a.provider} alt={a.name} className="size-8 !rounded-[0.6rem] !ring-0" />
              ) : (
                <span className="grid size-8 place-items-center rounded-[0.6rem]" style={{ background: a.color }}>
                  <Icon name={a.icon} className="size-4 text-white" />
                  <span className="sr-only">{a.name}</span>
                </span>
              )}
            </li>
          ))}
          {active.length > 2 && (
            <li className="grid size-8 shrink-0 place-items-center rounded-[0.6rem] bg-white/15 text-xs font-semibold ring-1 ring-white/15 sm:hidden">+{active.length - 2}</li>
          )}
          {active.length > 6 && (
            <li className="grid size-8 place-items-center rounded-[0.6rem] bg-white/15 text-xs font-semibold ring-1 ring-white/15 max-sm:hidden">+{active.length - 6}</li>
          )}
        </ul>
        <Link href="/accounts" className="inline-flex min-w-0 items-center gap-1 rounded-lg px-2 py-1.5 text-[0.82rem] sm:shrink-0 sm:gap-1.5 sm:whitespace-nowrap sm:px-2.5 sm:text-sm font-medium text-[var(--gold)] transition-colors hover:bg-white/10">
          {t("dashboard.manageAccounts")}
          <ArrowRightIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
