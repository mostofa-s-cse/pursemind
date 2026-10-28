import Link from "next/link";
import { ShieldCheckIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoMark } from "@/components/layout/logo";
import { AuthShowcase } from "@/features/auth/auth-showcase";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getT("landing");
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="aurora grain hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <Link href="/" aria-label="Hisabai">
          <LogoMark className="text-white" />
        </Link>
        <AuthShowcase />
        <p className="relative text-xs text-white/50">৳ BDT · হিসাবাই</p>
      </aside>

      <main className="mesh relative isolate flex flex-col overflow-hidden px-5 py-6 sm:px-10">
        <div className="grid-dots absolute inset-0 -z-10 opacity-60" aria-hidden="true" />
        <div className="blob aurora-drift -end-20 top-1/3 -z-10 size-72 bg-[var(--hue-violet)] opacity-20" aria-hidden="true" />
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Hisabai">
            <LogoMark className="lg:invisible" />
          </Link>
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <div className="rise gborder relative overflow-hidden rounded-3xl p-6 shadow-[0_30px_80px_-30px_oklch(0.3_0.1_262/0.45)] sm:p-8">
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[var(--hue-emerald)] via-[var(--hue-sky)] to-[var(--hue-violet)]" aria-hidden="true" />
            {children}
          </div>
          <p className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
            <ShieldCheckIcon className="size-4 shrink-0 text-[var(--hue-emerald)]" aria-hidden="true" />
            {t("hero.note")}
          </p>
        </div>
      </main>
    </div>
  );
}
