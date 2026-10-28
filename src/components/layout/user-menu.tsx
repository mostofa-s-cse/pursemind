"use client";

import Link from "next/link";
import { useT } from "next-i18next/client";
import { LogOutIcon, SettingsIcon, ShieldCheckIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/features/auth/actions";

export function UserMenu({ name, email, showAdmin = false }: { name: string; email: string; showAdmin?: boolean }) {
  const { t } = useT("common");
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "H";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={name}
        className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Avatar className="size-9">
          <AvatarFallback className="bg-primary/15 text-sm font-semibold text-primary">{initials}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="space-y-0.5">
            <p className="truncate text-sm font-medium text-foreground">{name}</p>
            <p className="truncate text-xs font-normal text-muted-foreground">{email}</p>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/settings" />}>
          <SettingsIcon aria-hidden="true" />
          {t("nav.settings")}
        </DropdownMenuItem>
        {showAdmin && (
          <DropdownMenuItem render={<Link href="/admin" />}>
            <ShieldCheckIcon aria-hidden="true" />
            Admin
          </DropdownMenuItem>
        )}
        <DropdownMenuItem variant="destructive" onClick={() => signOut()}>
          <LogOutIcon aria-hidden="true" />
          {t("actions.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
