import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { AuthForm } from "@/features/auth/auth-form";
import { loginSearchSchema, parseSearch } from "@/lib/schemas/search";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("auth");
  return { title: t("login.title") };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { t } = await getT("auth");
  const { next, link, deleted } = parseSearch(loginSearchSchema, await searchParams);
  const linkInvalid = link === "invalid";
  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">{t("login.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("login.subtitle")}</p>
      </header>
      {deleted && (
        <p role="status" className="rounded-lg border bg-card px-3 py-2 text-sm text-muted-foreground">
          {t("deleted")}
        </p>
      )}
      {linkInvalid && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {t("errors.linkInvalid")}
        </p>
      )}
      <AuthForm mode="login" next={next} />
    </div>
  );
}
