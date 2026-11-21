import Link from "next/link";
import { cookies } from "next/headers";
import { getT } from "@/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { NotificationBell } from "@/features/notifications/notification-bell";
import { AddTransactionButton, MobileAddFab } from "@/features/transactions/add-button";
import { AppSidebar } from "./app-sidebar";
import { HeaderLead } from "./header-lead";
import { AppFooter } from "./app-footer";
import { MobileNav } from "./mobile-nav";
import { BazaarShell } from "@/components/skin/bazaar-shell";
import { parseSkin, SKIN_COOKIE } from "@/lib/skin";
import { UserMenu } from "./user-menu";

export async function AppShell({
  name,
  email,
  unread,
  avatarUrl = null,
  showAdmin = false,
  children,
}: {
  name: string;
  email: string;
  unread: number;
  avatarUrl?: string | null;
  showAdmin?: boolean;
  children: React.ReactNode;
}) {
  const { t } = await getT("common");
  const { t: tl, lng } = await getT("landing");
  // shadcn's sidebar remembers expanded/collapsed in this cookie; read it so the first paint matches.
  const jar = await cookies();
  const defaultOpen = jar.get("sidebar_state")?.value !== "false";

  // "Sunrise Bazaar" skin: the design's top-bar layout instead of the sidebar.
  if (parseSkin(jar.get(SKIN_COOKIE)?.value) === "bazaar") {
    return (
      <BazaarShell name={name} email={email} unread={unread} avatarUrl={avatarUrl} showAdmin={showAdmin}>
        {children}
      </BazaarShell>
    );
  }

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t("nav.skip")}
      </a>

      <AppSidebar unread={unread} />

      <SidebarInset className="min-w-0 bg-transparent">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.06] bg-background/35 px-4 backdrop-blur-lg dark:bg-white/[0.02] sm:px-6 md:gap-3 md:border-border/60 md:bg-background/70 md:shadow-none md:backdrop-blur-2xl dark:md:bg-background/70">
          <SidebarTrigger className="-ms-1.5 size-9 max-md:hidden" />
          <Separator orientation="vertical" className="me-1 data-vertical:h-5 data-vertical:self-center max-md:hidden" />
          <HeaderLead name={name} avatar={<UserMenu name={name} email={email} avatarUrl={avatarUrl} showAdmin={showAdmin} />} />
          <div className="hidden min-w-0 flex-1 md:block" />
          <div className="hdr-actions flex items-center gap-2 md:gap-1">
            <AddTransactionButton className="me-2 hidden sm:inline-flex" />
            <LanguageSwitcher className="max-md:hidden" />
            <ThemeToggle />
            <NotificationBell unread={unread} />
          </div>
        </header>

        <div id="main" tabIndex={-1} className="@container/main mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-5 outline-none sm:px-6 sm:pt-6 md:pb-12">
          {children}
        </div>

        <AppFooter t={t} tl={tl} lng={lng} />
      </SidebarInset>

      <MobileNav addSlot={<MobileAddFab />} unread={unread} />
    </SidebarProvider>
  );
}
