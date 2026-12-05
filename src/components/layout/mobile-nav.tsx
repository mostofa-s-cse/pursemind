"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "next-i18next/client";
import { MenuIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { MOBILE_TABS, PRIMARY_NAV, SECONDARY_NAV } from "./nav";
import { useIsActive } from "./nav-links";

/** App-icon tints for the More sheet, like the home screen of a phone. */
const TINT: Record<string, string> = {
  "/transfers": "#0ea5e9", "/budgets": "#f59e0b", "/goals": "#ef4444", "/debts": "#8b5cf6", "/recurring": "#14b8a6",
  "/calendar": "#f97316", "/notes": "#eab308", "/todos": "#22c55e", "/reports": "#6366f1", "/ai": "#ec4899", "/notifications": "#dc2626", "/settings": "#64748b",
};

export function MobileNav({ addSlot, unread, showAi = true }: { addSlot: React.ReactNode; unread: number; showAi?: boolean }) {
  const { t } = useT("common");
  const isActive = useIsActive();
  const [open, setOpen] = useState(false);

  const tabs = PRIMARY_NAV.filter((n) => (MOBILE_TABS as readonly string[]).includes(n.href));
  // The assistant has no place in the menu until it can answer (an AI key is set and the admin has not switched it off).
  const more = [...PRIMARY_NAV.filter((n) => !(MOBILE_TABS as readonly string[]).includes(n.href) && (showAi || n.href !== "/ai")), ...SECONDARY_NAV];
  const moreActive = more.some((n) => isActive(n.href));

  const tab = (active: boolean) =>
    cn(
      "press my-1.5 flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[0.7rem] transition-colors [&_svg]:transition-all",
      active ? "font-semibold text-primary [&_svg]:stroke-[2.3]" : "font-medium text-foreground/85",
    );

  return (
    <>
      <nav
        aria-label={t("nav.main")}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
      >
        <div className="pointer-events-auto mx-auto flex max-w-xl items-center rounded-full bg-card/75 px-1.5 shadow-[0_8px_30px_-8px_rgb(0_0_0/0.35),inset_0_1px_0_0_rgb(255_255_255/0.1)] ring-1 ring-border backdrop-blur-2xl backdrop-saturate-150">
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
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="max-h-[85dvh] gap-0 rounded-t-[1.75rem] border-t border-white/15 bg-card/70 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[inset_0_1px_0_0_rgb(255_255_255/0.12)] backdrop-blur-2xl backdrop-saturate-150 supports-[backdrop-filter]:bg-card/60"
        >
          <span className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/30" aria-hidden="true" />
          <SheetHeader className="flex-row items-center justify-between px-5 pb-2 pt-4">
            <SheetTitle className="text-2xl font-bold tracking-tight">{t("nav.more")}</SheetTitle>
            <SheetClose
              aria-label={t("actions.close")}
              className="press grid size-9 place-items-center rounded-full bg-foreground/10 text-muted-foreground transition-colors hover:text-foreground"
            >
              <XIcon className="size-4" aria-hidden="true" />
            </SheetClose>
          </SheetHeader>
          <ul className="grid grid-cols-4 gap-x-2 gap-y-5 overflow-y-auto px-4 pb-4 pt-3">
            {more.map(({ href, key, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(href) ? "page" : undefined}
                  className="press flex flex-col items-center gap-1.5 text-center text-[0.7rem] font-medium leading-tight"
                >
                  <span
                    className={cn(
                      "grid size-14 place-items-center rounded-[1.1rem] text-white shadow-md shadow-black/15 ring-1 ring-inset ring-white/20",
                      isActive(href) && "ring-2 ring-primary ring-offset-2 ring-offset-background",
                    )}
                    style={{ backgroundImage: `linear-gradient(145deg, ${TINT[href] ?? "#64748b"}, color-mix(in oklab, ${TINT[href] ?? "#64748b"} 70%, black))` }}
                  >
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <span className={cn("line-clamp-2 max-w-full", isActive(href) && "font-semibold text-primary")}>{t(`nav.${key}`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </>
  );
}
