import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { env } from "@/lib/env";
import { intlLocale } from "@/lib/money";
import { LEGAL_DRAFT, TERMS_VERSION } from "@/lib/legal";

const SECTIONS = {
  terms: ["service", "eligibility", "account", "accuracy", "use", "ai", "thirdparty", "availability", "price", "liability", "indemnity", "ending", "changes", "law", "contact"],
  privacy: ["collect", "notcollect", "use", "ai", "access", "providers", "location", "cookies", "security", "retention", "rights", "breach", "children", "changes", "contact"],
} as const;

// The "last updated" date is the accepted version: raising TERMS_VERSION updates it and asks users to accept again.
const UPDATED = new Date(`${TERMS_VERSION}T00:00:00Z`);

export async function LegalDocument({ kind, back = "/login" }: { kind: "terms" | "privacy"; back?: "/login" | "/signup" }) {
  const { t, lng } = await getT("legal");
  const email = env().CONTACT_EMAIL;
  const num = new Intl.NumberFormat(intlLocale(lng));
  const date = new Intl.DateTimeFormat(intlLocale(lng), { dateStyle: "long", timeZone: "UTC" }).format(UPDATED);

  return (
    <article className="space-y-8">
      <Link href={back} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t(`${kind}.title`)}</h1>
        <p className="text-sm text-muted-foreground">{t("updated", { date })}</p>
        {LEGAL_DRAFT && <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm">{t("draft")}</p>}
        <p className="pt-2 text-muted-foreground">{t(`${kind}.intro`)}</p>
      </header>
      <ol className="space-y-6">
        {SECTIONS[kind].map((id, i) => (
          <li key={id} className="space-y-1.5">
            <h2 className="text-lg font-semibold">
              {num.format(i + 1)}. {t(`${kind}.sections.${id}.title`)}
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
