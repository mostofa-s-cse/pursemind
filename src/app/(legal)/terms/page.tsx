import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { LegalDocument } from "@/features/legal/legal-document";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("legal");
  return { title: t("terms.title") };
}

export default function Page() {
  return <LegalDocument kind="terms" />;
}
