import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { ForgotPasswordForm } from "@/features/auth/password-forms";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("auth");
  return { title: t("forgot.title") };
}

export default async function ForgotPasswordPage() {
  const { t } = await getT("auth");
  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">{t("forgot.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("forgot.subtitle")}</p>
      </header>
      <ForgotPasswordForm />
    </div>
  );
}
