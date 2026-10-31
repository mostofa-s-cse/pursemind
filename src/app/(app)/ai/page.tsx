import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { AiPanel, type SavedInsight } from "@/features/ai/ai-panel";
import { requireUser } from "@/lib/data/session";
import { getAiKey } from "@/lib/ai/key";
import { env } from "@/lib/env";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.ai") };
}

export default async function AiPage() {
  const { t, lng } = await getT("ai");
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("financial_insights")
    .select("id, kind, content, created_at")
    .in("kind", ["monthly_analysis", "savings_tips", "forecast"])
    .order("created_at", { ascending: false })
    .limit(12);

  const initial: SavedInsight[] = (data ?? []).map((r) => ({ id: r.id, kind: r.kind as SavedInsight["kind"], content: r.content, createdAt: r.created_at }));

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />
      <AiPanel configured={env().AI_STUB || !!(await getAiKey(supabase))} initial={initial} locale={lng} />
    </div>
  );
}
