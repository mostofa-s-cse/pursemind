import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { env } from "@/lib/env";
import { intlLocale } from "@/lib/money";

const SECTIONS = {
  terms: ["service", "account", "data", "use", "ai", "availability", "liability", "ending", "changes"],
  privacy: ["collect", "use", "ai", "providers", "cookies", "security", "retention", "rights", "children", "changes"],
} as const;

/** Bump when the text changes in a way users should know about. */
const UPDATED = new Date("2026-10-28T00:00:00Z");

export async function LegalDocument({ kind }: { kind: "terms" | "privacy" }) {
  const { t, lng } = await getT("legal");
  const email = env().CONTACT_EMAIL;
  const date = new Intl.DateTimeFormat(intlLocale(lng), { dateStyle: "long", timeZone: "UTC" }).format(UPDATED);

  return (
    <article className="space-y-8">
      <Link href="/login" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t(`${kind}.title`)}</h1>
        <p className="text-sm text-muted-foreground">{t("updated", { date })}</p>
        <p className="pt-2 text-muted-foreground">{t(`${kind}.intro`)}</p>
      </header>
      <ol className="space-y-6">
        {SECTIONS[kind].map((id, i) => (
          <li key={id} className="space-y-1.5">
            <h2 className="text-lg font-semibold">
              {i + 1}. {t(`${kind}.sections.${id}.title`)}
            </h2>
            <p className="leading-relaxed text-muted-foreground">{t(`${kind}.sections.${id}.body`)}</p>
          </li>
        ))}
      </ol>
      {email && (
        <p className="text-sm text-muted-foreground">
          {t("contact")}{" "}
          <a href={`mailto:${email}`} className="font-medium text-primary hover:underline">
            {email}
          </a>
        </p>
      )}
    </article>
  );
}
