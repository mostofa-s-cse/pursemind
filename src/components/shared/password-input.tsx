"use client";

import * as React from "react";
import { useT } from "next-i18next/client";
import { EyeIcon, EyeOffIcon, type LucideIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Password box with its own show/hide eye. Every password field in the app (sign in, sign up, reset, Settings) uses
 * this, so they look and behave the same. Works with react-hook-form's `register` (it forwards the ref) and as a plain
 * controlled input. `icon` adds a leading icon (the auth screens use a lock).
 */
export const PasswordInput = React.forwardRef<HTMLInputElement, Omit<React.ComponentProps<"input">, "type"> & { icon?: LucideIcon }>(
  ({ className, icon: Icon, ...props }, ref) => {
    const { t } = useT("common");
    const [show, setShow] = React.useState(false);
    return (
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />}
        <Input ref={ref} type={show ? "text" : "password"} className={cn("pe-11", Icon && "ps-10", className)} {...props} />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? t("passwordInput.hide") : t("passwordInput.show")}
          aria-pressed={show}
          className="absolute end-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {show ? <EyeOffIcon className="size-4" aria-hidden="true" /> : <EyeIcon className="size-4" aria-hidden="true" />}
        </button>
      </div>
    );
  },
);
PasswordInput.displayName = "PasswordInput";
