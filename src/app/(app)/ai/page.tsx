import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { AiPanel, type SavedInsight } from "@/features/ai/ai-panel";
import { listChats } from "@/lib/data/ai-chats";
import { requireUser } from "@/lib/data/session";
import { getAiKey } from "@/lib/ai/key";
import { env } from "@/lib/env";
import { aiSearchSchema, parseSearch } from "@/lib/schemas/search";
import { SummaryPanel } from "@/features/ai/summary-panel";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.ai") };
}

export default async function AiPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { summary } = parseSearch(aiSearchSchema, await searchParams);
  const { t, lng } = await getT("ai");
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("financial_insights")
    .select("id, kind, content, created_at")
    .in("kind", ["monthly_analysis", "savings_tips", "forecast"])
    .order("created_at", { ascending: false })
    .limit(12);

  // A chat list that cannot be read (wrong key, damaged value) must not take the whole page down: show no list and log it.
  const chats = await listChats().catch((error) => {
    console.error("[ai] could not list chats", error instanceof Error ? error.name : error);
    return [];
  });
  const configured = env().AI_STUB || !!(await getAiKey(supabase));
  const initial: SavedInsight[] = (data ?? []).map((r) => ({ id: r.id, kind: r.kind as SavedInsight["kind"], content: r.content, createdAt: r.created_at }));

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />
      {/* The summary is plain arithmetic on the user's own rows, so it shows even when no AI key is set. */}
      <SummaryPanel kind={summary} canAsk={configured} />
      <AiPanel configured={configured} initial={initial} chats={chats} locale={lng} />
    </div>
  );
}
