import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { ResetPasswordForm } from "@/features/auth/password-forms";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("auth");
  return { title: t("reset.title") };
}

/** Reached from the emailed link via /auth/callback, which signs the user in with a recovery session first. */
export default async function ResetPasswordPage() {
  const { t } = await getT("auth");
  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">{t("reset.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("reset.subtitle")}</p>
      </header>
      <ResetPasswordForm />
    </div>
  );
}
