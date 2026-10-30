import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LandingPage } from "@/features/landing/landing-page";
import { getT } from "@/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { APP_NAME } from "@/lib/brand";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("landing");
  return { title: { absolute: `${APP_NAME} · ${t("hero.title1")} ${t("hero.title2")}` }, description: t("hero.sub") };
}

export default async function Home() {
  // The proxy already sends signed-in visitors to /dashboard; this guards direct renders.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");
  return <LandingPage />;
}
