import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { LegalDocument } from "@/features/legal/legal-document";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("legal");
  return { title: t("privacy.title") };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  return <LegalDocument kind="privacy" back={(await searchParams).from === "signup" ? "/signup" : "/login"} />;
}
