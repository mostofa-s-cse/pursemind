import Link from "next/link";
import { ShieldCheckIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoMark } from "@/components/layout/logo";
import { AuthShowcase } from "@/features/auth/auth-showcase";
import { APP_NAME } from "@/lib/brand";
import { CursorEffect } from "@/components/cursor-effect";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getT("landing");
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <CursorEffect />
      <aside className="aurora grain hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <Link href="/" aria-label={APP_NAME}>
          <LogoMark onDark className="text-white" />
        </Link>
        <AuthShowcase />
        <p className="relative text-sm text-white/60">{t("footer.tagline")}</p>
      </aside>

      <main className="relative isolate flex flex-col overflow-hidden px-5 py-6 sm:px-10">
        {/* One quiet light source and a faint dot grid that fades out: calm, not a rainbow. */}
        <div className="grid-dots absolute inset-0 -z-10 opacity-50 [mask-image:radial-gradient(70%_60%_at_50%_45%,black,transparent)]" aria-hidden="true" />
        <div className="absolute start-1/2 top-[38%] -z-10 size-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[oklch(0.76_0.15_163/0.12)] blur-3xl dark:bg-[oklch(0.76_0.15_163/0.08)]" aria-hidden="true" />
        <div className="flex items-center justify-between">
          <Link href="/" aria-label={APP_NAME}>
            <LogoMark className="lg:invisible" />
          </Link>
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <div className="rise relative rounded-3xl border bg-card p-6 shadow-[0_1px_0_0_oklch(1_0_0/0.6)_inset,0_24px_60px_-32px_oklch(0.25_0.06_258/0.35)] sm:p-8 dark:shadow-[0_24px_60px_-32px_oklch(0_0_0/0.7)]">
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
