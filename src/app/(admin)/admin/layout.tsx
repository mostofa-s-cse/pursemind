import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon, ShieldCheckIcon } from "lucide-react";
import { LogoMark } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { AdminNav } from "@/features/admin/admin-nav";
import { requireSupport } from "@/lib/admin/guard";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin · Hisabai" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { isAdmin, profile, user } = await requireSupport();

  return (
    <div className="min-h-dvh bg-muted/30">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b bg-background/85 px-4 backdrop-blur-lg sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/admin" aria-label="Hisabai admin">
            <LogoMark />
          </Link>
          <Badge variant="secondary" className="gap-1">
            <ShieldCheckIcon className="size-3" aria-hidden="true" />
            {isAdmin ? "Admin" : "Support"}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-sm text-muted-foreground sm:inline">{profile.full_name ?? user.email}</span>
          <Link href="/dashboard" className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
            <ArrowLeftIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
            Back to app
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <aside>
          <AdminNav isAdmin={isAdmin} />
        </aside>
        <main id="main" tabIndex={-1} className="min-w-0 outline-none">
          {children}
        </main>
      </div>
    </div>
  );
}
