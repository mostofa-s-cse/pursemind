"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftIcon, LayoutDashboardIcon, MenuIcon, ScrollTextIcon, SettingsIcon, UsersIcon, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** Grows phase by phase (see docs/ADMIN_PLAN.md): add an entry when its page ships. */
const ITEMS: { href: string; label: string; icon: LucideIcon; adminOnly?: boolean }[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboardIcon },
  { href: "/admin/users", label: "Users", icon: UsersIcon },
  { href: "/admin/audit", label: "Audit log", icon: ScrollTextIcon },
  { href: "/admin/settings", label: "Settings", icon: SettingsIcon, adminOnly: true },
];

/** Same look as the app's sidebar links (dark sidebar, emerald marker on the active item). */
function Links({ isAdmin, onNavigate }: { isAdmin: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="space-y-0.5">
      {ITEMS.filter((i) => isAdmin || !i.adminOnly).map(({ href, label, icon: Icon }) => {
        const active = href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-sidebar-foreground/70 transition-colors",
                "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                active && "bg-sidebar-accent text-sidebar-accent-foreground",
              )}
            >
              {active && <span aria-hidden="true" className="absolute inset-y-2 start-0 w-0.5 rounded-full bg-sidebar-primary" />}
              <Icon className={cn("size-[1.1rem]", active && "text-sidebar-primary")} aria-hidden="true" />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AdminNav({ isAdmin }: { isAdmin: boolean }) {
  return (
    <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 py-2">
      <Links isAdmin={isAdmin} />
    </nav>
  );
}

/** Below the lg breakpoint the sidebar is hidden; this opens the same links in a drawer. */
export function AdminMobileNav({ isAdmin }: { isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="icon-lg" className="lg:hidden" aria-label="Open admin menu" onClick={() => setOpen(true)}>
        <MenuIcon className="size-5" aria-hidden="true" />
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar text-sidebar-foreground">
          <SheetHeader>
            <SheetTitle className="text-sidebar-accent-foreground">Admin</SheetTitle>
          </SheetHeader>
          <nav aria-label="Admin" className="flex-1 px-3">
            <Links isAdmin={isAdmin} onNavigate={() => setOpen(false)} />
          </nav>
          <div className="border-t border-sidebar-border p-3">
            <Link
              href="/dashboard"
              className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <ArrowLeftIcon className="size-[1.1rem] rtl:rotate-180" aria-hidden="true" />
              Back to app
            </Link>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
