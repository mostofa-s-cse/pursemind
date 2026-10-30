import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { AuthForm } from "@/features/auth/auth-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("auth");
  return { title: t("signup.title") };
}

export default async function SignupPage() {
  const { t } = await getT("auth");
  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">{t("signup.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("signup.subtitle")}</p>
      </header>
      <AuthForm mode="signup" />
    </div>
  );
}
