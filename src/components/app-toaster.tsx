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
          // A calm card: solid surface, soft border tinted by kind, colored icon. No edge bar (it poked out of the
          // rounded corners). Sonner positions its close button with `transform`, so that is reset before centering it.
          toast:
            "!rounded-xl !border !border-border !bg-popover !text-popover-foreground !shadow-[0_18px_50px_-24px_oklch(0.15_0.05_258/0.45)] !ps-4 !pe-11 !py-3",
          title: "!font-medium !text-sm !leading-snug",
          description: "!text-muted-foreground !text-xs",
          success: "!border-income/35 [&_[data-icon]]:!text-income",
          error: "!border-expense/35 [&_[data-icon]]:!text-expense",
          warning: "!border-warning/45 [&_[data-icon]]:!text-warning",
          info: "!border-primary/35 [&_[data-icon]]:!text-primary",
          closeButton:
            "!transform-none !start-auto !end-2.5 !top-1/2 !-translate-y-1/2 !size-6 !rounded-md !border-0 !bg-transparent !text-muted-foreground transition-colors hover:!bg-muted hover:!text-foreground [&>svg]:!size-3.5",
          actionButton: "!bg-primary !text-primary-foreground !rounded-lg",
        },
      }}
    />
  );
}
