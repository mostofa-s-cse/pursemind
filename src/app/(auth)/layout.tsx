import { getT } from "@/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoMark } from "@/components/layout/logo";
import { BanknoteIcon, BrainCircuitIcon, PiggyBankIcon, WalletIcon } from "lucide-react";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getT("auth");
  const points = [
    { icon: WalletIcon, text: t("hero.points.wallets") },
    { icon: PiggyBankIcon, text: t("hero.points.budgets") },
    { icon: BrainCircuitIcon, text: t("hero.points.ai") },
  ];

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="surface-hero relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <LogoMark className="text-white" />
        <div className="max-w-md space-y-8">
          <h2 className="text-balance text-4xl/tight font-semibold tracking-tight">{t("hero.headline")}</h2>
          <ul className="space-y-4">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm text-white/80">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <Icon className="size-4.5 text-[var(--gold)]" aria-hidden="true" />
                </span>
                <span className="pt-1.5">{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="flex items-center gap-2 text-xs text-white/50">
          <BanknoteIcon className="size-4" aria-hidden="true" /> ৳ BDT
        </p>
      </aside>

      <main className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <LogoMark className="lg:invisible" />
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</div>
      </main>
    </div>
  );
}
