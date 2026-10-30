import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { ShieldCheckIcon } from "lucide-react";
import { LogoMark } from "@/components/layout/logo";
import { UserMenu } from "@/components/layout/user-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/features/admin/admin-nav";
import { requireSupport } from "@/lib/admin/guard";
import { APP_NAME } from "@/lib/brand";
import { getAvatarUrl } from "@/lib/data/avatar";

export const metadata: Metadata = {
  title: { default: "Admin", template: `%s · Admin · ${APP_NAME}` },
  robots: { index: false, follow: false },
};

/** Same shell as the app (shadcn Sidebar + inset) so admin feels like the same product. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { isAdmin, profile, user } = await requireSupport();
  const defaultOpen = (await cookies()).get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        Skip to content
      </a>

      <AdminSidebar isAdmin={isAdmin} />

      <SidebarInset className="min-w-0 bg-transparent">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-2 border-b bg-background/80 px-4 backdrop-blur-lg sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger className="-ms-1.5 size-9" />
            <Separator orientation="vertical" className="me-1 data-vertical:h-5 data-vertical:self-center" />
            <Link href="/admin" aria-label={`${APP_NAME} admin`} className="md:hidden">
              <LogoMark showName={false} />
            </Link>
            <Badge variant="secondary" className="gap-1">
              <ShieldCheckIcon className="size-3" aria-hidden="true" />
              {isAdmin ? "Admin" : "Support"}
            </Badge>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <UserMenu name={profile.full_name ?? user.email ?? "Admin"} email={user.email ?? ""} avatarUrl={await getAvatarUrl()} />
          </div>
        </header>

        <div id="main" tabIndex={-1} className="@container/main mx-auto w-full max-w-7xl flex-1 px-4 pb-12 pt-6 outline-none sm:px-6">
          {children}
        </div>

        <footer className="sticky bottom-0 z-10 hidden border-t bg-background/85 backdrop-blur-lg lg:block">
          <p className="mx-auto w-full max-w-7xl px-4 py-3 text-[0.7rem] text-muted-foreground sm:px-6">{APP_NAME} admin · every action here is written to the audit log.</p>
        </footer>
      </SidebarInset>
    </SidebarProvider>
  );
}
