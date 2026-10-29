import Link from "next/link";
import { ShieldCheckIcon } from "lucide-react";
import { env } from "@/lib/env";
import { formatDate } from "@/lib/dates";

type T = (key: string, options?: Record<string, unknown>) => string;

/**
 * Slim footer pinned to the bottom of the window on desktop only (phones and tablets have the bottom tab bar instead):
 * copyright, the running version (package version + commit, set at build time in next.config.ts), build date, the
 * no-credentials promise, and the legal/contact links.
 */
export function AppFooter({ t, tl, lng }: { t: T; tl: T; lng: string }) {
  const version = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";
  const commit = process.env.NEXT_PUBLIC_APP_COMMIT;
  const built = process.env.NEXT_PUBLIC_BUILD_DATE;
  const contact = env().CONTACT_EMAIL;

  return (
    <footer className="sticky bottom-0 z-10 hidden border-t bg-background/85 backdrop-blur-lg lg:block">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1.5 px-4 py-3 text-[0.7rem] text-muted-foreground sm:px-6">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>{tl("footer.rights", { year: new Date().getFullYear() })}</span>
          <span aria-hidden="true">·</span>
          <span className="num rounded-md bg-muted px-1.5 py-0.5 font-medium text-foreground/80" title={commit ? `commit ${commit}` : undefined}>
            {t("appFooter.version", { version })}
            {commit ? ` · ${commit}` : ""}
          </span>
          {built && (
            <>
              <span aria-hidden="true">·</span>
              <span>{t("appFooter.built", { date: formatDate(built, lng) })}</span>
            </>
          )}
        </p>
        <p className="flex items-center gap-1.5 max-xl:hidden">
          <ShieldCheckIcon className="size-3.5 text-income" aria-hidden="true" />
          {tl("hero.note")}
        </p>
        <nav aria-label={tl("footer.legal")} className="flex gap-4">
          <Link href="/terms" className="hover:text-foreground">{tl("footer.terms")}</Link>
          <Link href="/privacy" className="hover:text-foreground">{tl("footer.privacy")}</Link>
          {contact && <a href={`mailto:${contact}`} className="hover:text-foreground">{t("appFooter.contact")}</a>}
        </nav>
      </div>
    </footer>
  );
}
