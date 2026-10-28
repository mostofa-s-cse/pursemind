"use client";

import { useChangeLanguage, useT } from "next-i18next/client";
import { LanguagesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LOCALES } from "@/i18n/config";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { t, i18n } = useT("common");
  const changeLanguage = useChangeLanguage();
  const current = i18n.resolvedLanguage ?? "en";
  const next = LOCALES.find((l) => l !== current) ?? "en";

  return (
    <Button
      variant="ghost"
      size="lg"
      className={className}
      onClick={() => changeLanguage(next)}
      aria-label={`${t("language.label")}: ${t(`language.${next}`)}`}
    >
      <LanguagesIcon aria-hidden="true" />
      <span lang={next}>{t(`language.${next}`)}</span>
    </Button>
  );
}
