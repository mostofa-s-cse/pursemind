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
import { LogoMark } from "./logo";
import { AppFooter } from "./app-footer";
import { MobileNav } from "./mobile-nav";
import { UserMenu } from "./user-menu";
import { APP_NAME } from "@/lib/brand";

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
  const defaultOpen = (await cookies()).get("sidebar_state")?.value !== "false";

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
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-2 border-b bg-background/80 px-3 backdrop-blur-lg sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger className="-ms-1.5 size-9 max-md:hidden" />
            <Separator orientation="vertical" className="me-1 data-vertical:h-5 data-vertical:self-center max-md:hidden" />
            <Link href="/dashboard" aria-label={APP_NAME} className="shrink-0 md:hidden">
              <LogoMark className="max-sm:gap-1.5 max-sm:[&>span:last-child]:text-base max-[339px]:[&>:first-child]:hidden" />
            </Link>
          </div>
          <div className="flex items-center min-[380px]:gap-1">
            <AddTransactionButton className="me-2 hidden sm:inline-flex" />
            <LanguageSwitcher className="max-sm:gap-1 max-sm:px-1 max-sm:text-xs" />
            <ThemeToggle className="max-[379px]:size-8" />
            <NotificationBell unread={unread} />
            <UserMenu name={name} email={email} avatarUrl={avatarUrl} showAdmin={showAdmin} />
          </div>
        </header>

        <div id="main" tabIndex={-1} className="@container/main mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-6 outline-none sm:px-6 md:pb-12">
          {children}
        </div>

        <AppFooter t={t} tl={tl} lng={lng} />
      </SidebarInset>

      <MobileNav addSlot={<MobileAddFab />} unread={unread} />
    </SidebarProvider>
  );
}
