import Link from "next/link";
import { BanknoteIcon, LandmarkIcon, PiggyBankIcon, SmartphoneIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { formatMoney } from "@/lib/money";

export async function HeroCard({
  total,
  bank,
  wallets,
  cash,
  savings,
}: {
  total: number;
  bank: number;
  wallets: number;
  cash: number;
  savings: number;
}) {
  const { t, lng } = await getT("finance");
  const chips = [
    { icon: LandmarkIcon, label: t("dashboard.bank"), value: bank },
    { icon: SmartphoneIcon, label: t("dashboard.wallets"), value: wallets },
    { icon: BanknoteIcon, label: t("dashboard.cash"), value: cash },
    { icon: PiggyBankIcon, label: t("dashboard.savingsAccounts"), value: savings },
  ];

  return (
    <section className="surface-hero relative overflow-hidden rounded-3xl p-5 shadow-lg sm:p-7">
      <p className="text-sm text-white/70">{t("dashboard.totalBalance")}</p>
      <p className="num mt-1.5 text-4xl font-semibold tracking-tight sm:text-5xl">{formatMoney(total, lng)}</p>
      <p className="mt-1 text-xs text-white/55">{t("dashboard.acrossAccounts")}</p>

      <ul className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {chips.map(({ icon: Icon, label, value }) => (
          <li key={label} className="rounded-2xl bg-white/8 p-3 ring-1 ring-white/10 backdrop-blur-sm">
            <p className="flex items-center gap-1.5 text-xs text-white/65">
              <Icon className="size-3.5" aria-hidden="true" />
              {label}
            </p>
            <p className="num mt-1 truncate text-base font-semibold">{formatMoney(value, lng)}</p>
          </li>
        ))}
      </ul>

      <Link href="/accounts" className="mt-5 inline-block text-sm font-medium text-[var(--gold)] hover:underline">
        {t("dashboard.manageAccounts")} →
      </Link>
    </section>
  );
}
