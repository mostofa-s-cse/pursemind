import Link from "next/link";
import { getT } from "@/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoMark } from "@/components/layout/logo";

export default async function LegalLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getT("legal");
  return (
    <div className="flex min-h-dvh flex-col px-5 py-6 sm:px-10">
      <header className="mx-auto flex w-full max-w-2xl items-center justify-between">
        <Link href="/" aria-label="Hisabai">
          <LogoMark />
        </Link>
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 py-10">{children}</main>
      <footer className="mx-auto flex w-full max-w-2xl gap-4 border-t pt-4 text-sm text-muted-foreground">
        <Link href="/terms" className="hover:text-foreground">
          {t("footer.terms")}
        </Link>
        <Link href="/privacy" className="hover:text-foreground">
          {t("footer.privacy")}
        </Link>
      </footer>
    </div>
  );
}
