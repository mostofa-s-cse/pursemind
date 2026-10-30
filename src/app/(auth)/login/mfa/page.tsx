import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { MfaCodeForm } from "@/features/auth/mfa-forms";
import { mfaState } from "@/features/auth/mfa";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("auth");
  return { title: t("mfa.title") };
}

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { next } = await searchParams;
  if (!(await mfaState(supabase)).needsCode) redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");

  const { t } = await getT("auth");
  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">{t("mfa.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("mfa.subtitle")}</p>
      </header>
      <MfaCodeForm next={next} />
    </div>
  );
}
