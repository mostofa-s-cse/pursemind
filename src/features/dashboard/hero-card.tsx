import Link from "next/link";
import { ArrowRightIcon, BanknoteIcon, LandmarkIcon, PiggyBankIcon, SmartphoneIcon } from "lucide-react";
import { BrandLogo, isBrand } from "@/components/brand-logo";
import { Icon } from "@/components/icon";
import { getT } from "@/i18n/server";
import { PrivateAmount } from "@/components/shared/private-amount";
import { formatMoney } from "@/lib/money";

export async function HeroCard({
  total,
  bank,
  wallets,
  cash,
  savings,
  accounts = [],
}: {
  total: number;
  bank: number;
  wallets: number;
  cash: number;
  savings: number;
  accounts?: { id: string; name: string; provider: string | null; icon: string; color: string; is_active: boolean }[];
}) {
  const { t, lng } = await getT("finance");
  const chips = [
    { icon: LandmarkIcon, label: t("dashboard.bank"), value: bank },
    { icon: SmartphoneIcon, label: t("dashboard.wallets"), value: wallets },
    { icon: BanknoteIcon, label: t("dashboard.cash"), value: cash },
    { icon: PiggyBankIcon, label: t("dashboard.savingsAccounts"), value: savings },
  ];

  const active = accounts.filter((a) => a.is_active);

  return (
    <section className="@container/hero surface-hero relative flex h-full flex-col overflow-hidden rounded-3xl p-5 shadow-lg sm:p-7">
      <p className="text-sm text-white/70">{t("dashboard.totalBalance")}</p>
      <p className="num mt-1.5 text-3xl font-semibold tracking-tight @md/hero:text-4xl @xl/hero:text-5xl">
        <PrivateAmount>{formatMoney(total, lng)}</PrivateAmount>
      </p>
      <p className="mt-1 text-xs text-white/55">{t("dashboard.acrossAccounts")}</p>

      <ul className="mt-6 grid grid-cols-2 gap-2.5 @xl/hero:grid-cols-4">
        {chips.map(({ icon: Icon, label, value }) => (
          <li key={label} className="rounded-2xl bg-white/8 p-3 ring-1 ring-white/10 backdrop-blur-sm">
            <p className="flex items-center gap-1.5 text-xs text-white/65">
              <Icon className="size-3.5" aria-hidden="true" />
              {label}
            </p>
            <p className="num mt-1 truncate text-base font-semibold"><PrivateAmount>{formatMoney(value, lng)}</PrivateAmount></p>
          </li>
        ))}
      </ul>

      {/* The user's own accounts at a glance (real wallet logos), with the way in to manage them. */}
      <div className="mt-auto flex items-center justify-between gap-3 pt-5">
        <ul className="flex flex-wrap gap-1.5" aria-label={t("dashboard.acrossAccounts")}>
          {active.slice(0, 6).map((a) => (
            <li key={a.id} title={a.name} className="rounded-[0.7rem] ring-1 ring-white/15">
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
          {active.length > 6 && (
            <li className="grid size-8 place-items-center rounded-[0.6rem] bg-white/15 text-xs font-semibold ring-1 ring-white/15">+{active.length - 6}</li>
          )}
        </ul>
        <Link href="/accounts" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-[var(--gold)] transition-colors hover:bg-white/10">
          {t("dashboard.manageAccounts")}
          <ArrowRightIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
