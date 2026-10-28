"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "next-i18next/client";
import { MenuIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { MOBILE_TABS, PRIMARY_NAV, SECONDARY_NAV } from "./nav";
import { useIsActive } from "./nav-links";

export function MobileNav({ addSlot, unread }: { addSlot: React.ReactNode; unread: number }) {
  const { t } = useT("common");
  const isActive = useIsActive();
  const [open, setOpen] = useState(false);

  const tabs = PRIMARY_NAV.filter((n) => (MOBILE_TABS as readonly string[]).includes(n.href));
  const more = [...PRIMARY_NAV.filter((n) => !(MOBILE_TABS as readonly string[]).includes(n.href)), ...SECONDARY_NAV];
  const moreActive = more.some((n) => isActive(n.href));

  const tab = (active: boolean) =>
    cn(
      "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[0.68rem] font-medium transition-colors",
      active ? "text-primary" : "text-muted-foreground",
    );

  return (
    <>
      <nav
        aria-label={t("nav.main")}
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
      >
        <div className="mx-auto flex max-w-xl items-center">
          {tabs.slice(0, 2).map(({ href, key, icon: Icon }) => (
            <Link key={href} href={href} className={tab(isActive(href))} aria-current={isActive(href) ? "page" : undefined}>
              <Icon className="size-5" aria-hidden="true" />
              {t(`nav.${key}`).split(" ")[0]}
            </Link>
          ))}
          <div className="flex flex-1 justify-center">{addSlot}</div>
          {tabs.slice(2).map(({ href, key, icon: Icon }) => (
            <Link key={href} href={href} className={tab(isActive(href))} aria-current={isActive(href) ? "page" : undefined}>
              <Icon className="size-5" aria-hidden="true" />
              {t(`nav.${key}`).split(" ")[0]}
            </Link>
          ))}
          <button type="button" onClick={() => setOpen(true)} className={tab(moreActive)} aria-haspopup="dialog">
            <span className="relative">
              <MenuIcon className="size-5" aria-hidden="true" />
              {unread > 0 && <span className="absolute -end-1 -top-0.5 size-2 rounded-full bg-destructive" />}
            </span>
            {t("nav.more")}
          </button>
        </div>
      </nav>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[80dvh] rounded-t-2xl">
          <SheetHeader>
            <SheetTitle>{t("nav.more")}</SheetTitle>
          </SheetHeader>
          <ul className="grid grid-cols-3 gap-2 overflow-y-auto px-4 pb-6">
            {more.map(({ href, key, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border bg-card p-3 text-center text-xs font-medium",
                    isActive(href) && "border-primary/50 bg-primary/5 text-primary",
                  )}
                >
                  <Icon className="size-5" aria-hidden="true" />
                  {t(`nav.${key}`)}
                </Link>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </>
  );
}
