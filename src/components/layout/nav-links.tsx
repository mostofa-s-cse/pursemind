"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "next-i18next/client";
import { cn } from "@/lib/utils";
import { PRIMARY_NAV, SECONDARY_NAV } from "./nav";

export function useIsActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarLinks({ group, badges = {} }: { group: "primary" | "secondary"; badges?: Record<string, number> }) {
  const items = group === "primary" ? PRIMARY_NAV : SECONDARY_NAV;
  const { t } = useT("common");
  const isActive = useIsActive();

  return (
    <ul className="space-y-0.5">
      {items.map(({ href, key, icon: Icon }) => {
        const active = isActive(href);
        const badge = badges[href];
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-sidebar-foreground/70 transition-colors",
                "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                active && "bg-sidebar-accent text-sidebar-accent-foreground",
              )}
            >
              {active && (
                <span aria-hidden="true" className="absolute inset-y-2 start-0 w-0.5 rounded-full bg-sidebar-primary" />
              )}
              <Icon className={cn("size-[1.1rem]", active && "text-sidebar-primary")} aria-hidden="true" />
              <span className="flex-1 truncate">{t(`nav.${key}`)}</span>
              {badge ? (
                <span className="grid min-w-5 place-items-center rounded-full bg-sidebar-primary px-1.5 text-[0.65rem] font-semibold text-sidebar-primary-foreground">
                  {badge > 99 ? "99+" : badge}
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
