import type { I18nConfig } from "next-i18next/proxy";

export const LOCALES = ["en", "bn"] as const;
export type Locale = (typeof LOCALES)[number];

export const NAMESPACES = ["common", "auth", "finance", "reports", "ai", "settings", "legal", "landing", "notes", "todos"] as const;

const i18nConfig: I18nConfig = {
  supportedLngs: [...LOCALES],
  fallbackLng: "en",
  defaultNS: "common",
  ns: [...NAMESPACES],
  localeInPath: false,
  resourceLoader: (language, namespace) =>
    import(`./locales/${language}/${namespace}.json`),
};

export default i18nConfig;
