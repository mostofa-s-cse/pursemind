import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon, ShieldCheckIcon } from "lucide-react";
import { LogoMark } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { AdminMobileNav, AdminNav } from "@/features/admin/admin-nav";
import { requireSupport } from "@/lib/admin/guard";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin · Hisabai" },
  robots: { index: false, follow: false },
};

/** Mirrors the app shell (dark fixed sidebar on large screens, sticky header) so admin feels like the same product. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { isAdmin, profile, user } = await requireSupport();
  const roleBadge = (
    <Badge variant="secondary" className="gap-1">
      <ShieldCheckIcon className="size-3" aria-hidden="true" />
      {isAdmin ? "Admin" : "Support"}
    </Badge>
  );

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <div className="flex h-16 items-center gap-3 px-5">
          <Link href="/admin" aria-label="Hisabai admin">
            <LogoMark className="text-sidebar-accent-foreground" />
          </Link>
        </div>
        <AdminNav isAdmin={isAdmin} />
        <div className="border-t border-sidebar-border p-3">
          <Link
            href="/dashboard"
            className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <ArrowLeftIcon className="size-[1.1rem] rtl:rotate-180" aria-hidden="true" />
            Back to app
          </Link>
        </div>
      </aside>

      <div className="lg:ps-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b bg-background/80 px-4 backdrop-blur-lg sm:px-6">
          <div className="flex min-w-0 items-center gap-1 sm:gap-2">
            <AdminMobileNav isAdmin={isAdmin} />
            <Link href="/admin" aria-label="Hisabai admin" className="lg:hidden">
              <LogoMark />
            </Link>
            <span className="hidden lg:inline-flex">{roleBadge}</span>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <span className="lg:hidden">{roleBadge}</span>
            <span className="hidden max-w-48 truncate text-sm text-muted-foreground md:inline">{profile.full_name ?? user.email}</span>
            <Link
              href="/dashboard"
              aria-label="Back to app"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
            >
              <ArrowLeftIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
              <span className="hidden sm:inline">Back to app</span>
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl px-4 pb-10 pt-6 outline-none sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
