"use client";

import { useTheme } from "next-themes";
import { Toaster } from "sonner";

/**
 * Toasts in the app's own colors instead of sonner's bright defaults: a card surface, a colored edge and icon per
 * kind (emerald success, rose error, gold warning), and the current light/dark theme.
 */
export function AppToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      position="top-center"
      closeButton
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      gap={10}
      toastOptions={{
        classNames: {
          toast:
            "!rounded-2xl !border !border-border !bg-popover/95 !pe-10 !text-popover-foreground !shadow-[0_18px_50px_-24px_oklch(0.15_0.05_258/0.45)] backdrop-blur-md !ps-4 !py-3.5 before:absolute before:inset-y-3 before:start-0 before:w-1 before:rounded-full before:bg-[var(--toast-edge,var(--border))]",
          title: "!font-medium !text-sm",
          description: "!text-muted-foreground !text-xs",
          success: "[--toast-edge:var(--income)] [&_[data-icon]]:!text-income",
          error: "[--toast-edge:var(--expense)] [&_[data-icon]]:!text-expense",
          warning: "[--toast-edge:var(--warning)] [&_[data-icon]]:!text-warning",
          info: "[--toast-edge:var(--primary)] [&_[data-icon]]:!text-primary",
          closeButton: "!start-auto !end-2 !top-1/2 !-translate-y-1/2 !translate-x-0 !border-0 !bg-transparent !text-muted-foreground hover:!bg-muted hover:!text-foreground",
          actionButton: "!bg-primary !text-primary-foreground !rounded-lg",
        },
      }}
    />
  );
}
