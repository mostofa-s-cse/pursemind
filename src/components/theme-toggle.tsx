"use client";

import { useTheme } from "next-themes";
import { useT } from "next-i18next/client";
import { MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const { t } = useT("common");

  return (
    <Button
      variant="ghost"
      size="icon-lg"
      className={className}
      aria-label={t("theme.toggle")}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <SunIcon className="size-[1.1rem] scale-100 dark:scale-0" aria-hidden="true" />
      <MoonIcon className="absolute size-[1.1rem] scale-0 dark:scale-100" aria-hidden="true" />
    </Button>
  );
}
