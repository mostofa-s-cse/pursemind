"use client";

import Link from "next/link";
import { useT } from "next-i18next/client";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { LogoMark } from "./logo";
import { PRIMARY_NAV, SECONDARY_NAV, type NavItem } from "./nav";
import { useIsActive } from "./nav-links";
import { APP_NAME } from "@/lib/brand";

/**
 * The app's main navigation on shadcn's Sidebar: full width on desktop, collapses to icons (Ctrl/Cmd+B or the
 * header button, remembered in a cookie), and becomes a slide-in sheet on phones.
 */
export function AppSidebar({ unread, showAi = true }: { unread: number; showAi?: boolean }) {
  const { t } = useT("common");
  const isActive = useIsActive();
  const { isMobile, setOpenMobile } = useSidebar();
  const close = () => isMobile && setOpenMobile(false);

  const menu = (items: NavItem[], badges: Record<string, number> = {}) => (
    <SidebarMenu className="gap-1">
      {items.map(({ href, key, icon: Icon }) => {
        const label = t(`nav.${key}`);
        const badge = badges[href];
        return (
          <SidebarMenuItem key={href}>
            <SidebarMenuButton
              isActive={isActive(href)}
              tooltip={label}
              className="h-10 gap-3 px-3 data-active:font-semibold [&_svg]:size-[1.1rem] data-active:[&_svg]:text-sidebar-primary"
              render={<Link href={href} onClick={close} aria-current={isActive(href) ? "page" : undefined} />}
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </SidebarMenuButton>
            {badge ? <SidebarMenuBadge className="peer-data-[size=default]/menu-button:top-2.5 bg-sidebar-primary text-sidebar-primary-foreground">{badge > 99 ? "99+" : badge}</SidebarMenuBadge> : null}
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );

  return (
    <Sidebar collapsible="icon" aria-label={t("nav.main")}>
      <SidebarHeader className="h-16 justify-center">
        <Link href="/dashboard" aria-label={APP_NAME} onClick={close} className="flex items-center px-1.5 group-data-[collapsible=icon]:px-0">
          <LogoMark onDark className="text-sidebar-accent-foreground group-data-[collapsible=icon]:[&>svg]:size-8 group-data-[collapsible=icon]:[&>span:last-child]:hidden" />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>{menu(PRIMARY_NAV.filter((n) => showAi || n.href !== "/ai"))}</SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator className="mx-3" />
        <SidebarGroup>
          <SidebarGroupContent>{menu(SECONDARY_NAV, { "/notifications": unread })}</SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
