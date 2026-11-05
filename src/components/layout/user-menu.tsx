"use client";

import { useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { LogOutIcon, SettingsIcon, ShieldCheckIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BusyOverlay } from "@/components/shared/busy-overlay";
import { signOut } from "@/features/auth/actions";
import { guard, isNetFailure } from "@/lib/net/guard";

export function UserMenu({ name, email, avatarUrl, showAdmin = false }: { name: string; email: string; avatarUrl?: string | null; showAdmin?: boolean }) {
  const { t } = useT("common");
  const [signingOut, startTransition] = useTransition();
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "H";

  const out = () =>
    startTransition(async () => {
      const res = await guard(() => signOut());
      if (isNetFailure(res)) toast.error(t(res.error));
    });

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={name}
        className="rounded-[0.9rem] outline-none md:rounded-full focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Avatar className="size-11 rounded-[0.9rem] after:rounded-[0.9rem] md:size-9 md:rounded-full md:after:rounded-full">
          {avatarUrl && <AvatarImage src={avatarUrl} alt="" className="rounded-[0.9rem] object-cover md:rounded-full" />}
          <AvatarFallback className="rounded-[0.9rem] bg-primary/15 text-sm font-semibold text-primary md:rounded-full">{initials}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-xl p-1.5 shadow-[0_18px_50px_-24px_oklch(0.2_0.05_258/0.45)] [&_[data-slot=dropdown-menu-item]]:h-9 [&_[data-slot=dropdown-menu-item]]:rounded-lg [&_[data-slot=dropdown-menu-item]]:px-2.5">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-3 px-2 py-2">
            <Avatar className="size-10">
              {avatarUrl && <AvatarImage src={avatarUrl} alt="" className="object-cover" />}
              <AvatarFallback className="bg-primary/15 text-sm font-semibold text-primary">{initials}</AvatarFallback>
            </Avatar>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-foreground">{name}</span>
              <span className="block truncate text-xs font-normal text-muted-foreground">{email}</span>
            </span>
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
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={out}>
          <LogOutIcon aria-hidden="true" />
          {t("actions.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {signingOut && <BusyOverlay label={t("state.signingOut")} />}
    </>
  );
}
