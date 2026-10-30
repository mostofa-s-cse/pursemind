"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftIcon, LayoutDashboardIcon, ScrollTextIcon, SettingsIcon, UsersIcon, type LucideIcon } from "lucide-react";
import { LogoMark } from "@/components/layout/logo";
import { APP_NAME } from "@/lib/brand";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

/** Grows phase by phase (see docs/ADMIN_PLAN.md): add an entry when its page ships. */
const ITEMS: { href: string; label: string; icon: LucideIcon; adminOnly?: boolean }[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboardIcon },
  { href: "/admin/users", label: "Users", icon: UsersIcon },
  { href: "/admin/audit", label: "Audit log", icon: ScrollTextIcon },
  { href: "/admin/settings", label: "Settings", icon: SettingsIcon, adminOnly: true },
];

const button = "h-10 gap-3 px-3 data-active:font-semibold [&_svg]:size-[1.1rem] data-active:[&_svg]:text-sidebar-primary";

/** Admin navigation on shadcn's Sidebar, same behavior as the app: collapses to icons, a sheet on phones. */
export function AdminSidebar({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const close = () => isMobile && setOpenMobile(false);

  return (
    <Sidebar collapsible="icon" aria-label="Admin">
      <SidebarHeader className="h-16 justify-center">
        <Link href="/admin" aria-label={`${APP_NAME} admin`} onClick={close} className="flex items-center px-1.5 group-data-[collapsible=icon]:px-0">
          <LogoMark onDark className="text-sidebar-accent-foreground group-data-[collapsible=icon]:[&>svg]:size-8 group-data-[collapsible=icon]:[&>span:last-child]:hidden" />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Admin</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {ITEMS.filter((i) => isAdmin || !i.adminOnly).map(({ href, label, icon: Icon }) => {
                const active = href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton
                      isActive={active}
                      tooltip={label}
                      className={button}
                      render={<Link href={href} onClick={close} aria-current={active ? "page" : undefined} />}
                    >
                      <Icon aria-hidden="true" />
                      <span>{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu className="gap-1">
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Back to app" className={button} render={<Link href="/dashboard" onClick={close} />}>
              <ArrowLeftIcon className="rtl:rotate-180" aria-hidden="true" />
              <span>Back to app</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
