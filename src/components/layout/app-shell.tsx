import Link from "next/link";
import { BellIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { AddTransactionButton, MobileAddFab } from "@/features/transactions/add-button";
import { LogoMark } from "./logo";
import { MobileNav } from "./mobile-nav";
import { SidebarLinks } from "./nav-links";
import { UserMenu } from "./user-menu";

export async function AppShell({
  name,
  email,
  unread,
  showAdmin = false,
  children,
}: {
  name: string;
  email: string;
  unread: number;
  showAdmin?: boolean;
  children: React.ReactNode;
}) {
  const { t } = await getT("common");

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t("nav.skip")}
      </a>

      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <div className="flex h-16 items-center px-5">
          <Link href="/dashboard" aria-label="Hisabai">
            <LogoMark className="text-sidebar-accent-foreground" />
          </Link>
        </div>
        <nav aria-label={t("nav.main")} className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
          <SidebarLinks group="primary" />
          <div className="border-t border-sidebar-border pt-4">
            <SidebarLinks group="secondary" badges={{ "/notifications": unread }} />
          </div>
        </nav>
      </aside>

      <div className="lg:ps-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b bg-background/80 px-4 backdrop-blur-lg sm:px-6">
          <div className="lg:hidden">
            <Link href="/dashboard" aria-label="Hisabai">
              <LogoMark />
            </Link>
          </div>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-1">
            <AddTransactionButton className="me-2 hidden sm:inline-flex" />
            <LanguageSwitcher />
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon-lg"
              className="relative"
              nativeButton={false}
              render={<Link href="/notifications" aria-label={`${t("nav.notifications")}${unread ? ` (${unread})` : ""}`} />}
            >
              <BellIcon className="size-[1.1rem]" aria-hidden="true" />
              {unread > 0 && (
                <span className="absolute end-1.5 top-1.5 size-2 rounded-full bg-destructive ring-2 ring-background" />
              )}
            </Button>
            <UserMenu name={name} email={email} showAdmin={showAdmin} />
          </div>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 outline-none sm:px-6 lg:pb-10">
          {children}
        </main>
      </div>

      <MobileNav addSlot={<MobileAddFab />} unread={unread} />
    </div>
  );
}
