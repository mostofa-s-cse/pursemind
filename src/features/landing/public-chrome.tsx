import Link from "next/link";
import { getT } from "@/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoMark } from "@/components/layout/logo";
import { cn } from "@/lib/utils";
import { ScrollHeader } from "./scroll-header";
import { APP_NAME } from "@/lib/brand";
import { SectionLink } from "./section-link";

/**
 * Header and footer shared by every public page (landing, terms, privacy), so they read as one site. The header is
 * transparent at the top and gains a border and blur once the page scrolls.
 */
export async function PublicHeader({ sections = true }: { sections?: boolean }) {
  const { t } = await getT("landing");
  return (
    <ScrollHeader className="sticky top-0 z-40 border-b border-transparent transition-[background-color,border-color] duration-300 data-[scrolled]:border-border data-[scrolled]:bg-background/85 data-[scrolled]:backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label={APP_NAME} className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <LogoMark />
        </Link>
        {sections && (
          <nav className="hidden items-center gap-1 text-sm font-medium text-muted-foreground lg:flex" aria-label="Sections">
            {(["features", "ai", "security", "faq"] as const).map((id) => (
              <SectionLink key={id} section={id} className="rounded-lg px-3 py-2 transition-colors hover:text-foreground">
                {t(`nav.${id}`)}
              </SectionLink>
            ))}
          </nav>
        )}
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeToggle />
          <Link href="/login" className="hidden h-9 items-center rounded-lg px-3 text-sm font-medium transition-colors hover:bg-muted sm:inline-flex">
            {t("nav.login")}
          </Link>
          <Link
            href="/signup"
            className="ms-1 inline-flex h-9 items-center whitespace-nowrap rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            {t("nav.signup")}
          </Link>
        </div>
      </div>
    </ScrollHeader>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <nav className="space-y-3 text-sm" aria-label={title}>
      <p className="font-semibold">{title}</p>
      <div className="flex flex-col gap-2.5 text-muted-foreground [&>a]:w-fit [&>a]:transition-colors [&>a:hover]:text-foreground">{children}</div>
    </nav>
  );
}

export async function PublicFooter({ className }: { className?: string }) {
  const { t } = await getT("landing");
  return (
    <footer className={cn("border-t", className)}>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <LogoMark />
          <p className="max-w-xs text-sm font-medium leading-relaxed">{t("footer.tagline")}</p>
          <p className="max-w-xs text-xs text-muted-foreground">{t("footer.meaning")}</p>
          <p className="text-xs text-muted-foreground">{t("hero.note")}</p>
        </div>
        <FooterColumn title={t("footer.product")}>
          <SectionLink section="features">{t("nav.features")}</SectionLink>
          <SectionLink section="ai">{t("nav.ai")}</SectionLink>
          <SectionLink section="security">{t("nav.security")}</SectionLink>
          <SectionLink section="faq">{t("nav.faq")}</SectionLink>
        </FooterColumn>
        <FooterColumn title={t("footer.account")}>
          <Link href="/signup">{t("nav.signup")}</Link>
          <Link href="/login">{t("nav.login")}</Link>
        </FooterColumn>
        <FooterColumn title={t("footer.legal")}>
          <Link href="/terms">{t("footer.terms")}</Link>
          <Link href="/privacy">{t("footer.privacy")}</Link>
        </FooterColumn>
      </div>
      <div className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-muted-foreground sm:px-6">{t("footer.rights", { year: new Date().getFullYear() })}</p>
      </div>
    </footer>
  );
}
