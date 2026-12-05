import { after } from "next/server";
import { getT } from "@/i18n/server";
import { AppShell } from "@/components/layout/app-shell";
import { TransactionFormProvider } from "@/features/transactions/transaction-form";
import { getProfile, requireUser } from "@/lib/data/session";
import { drainIfQueued } from "@/lib/jobs/drain-if-queued";
import { enqueueJob } from "@/lib/jobs/enqueue";
import { drainThrottled } from "@/lib/jobs/serverless";
import { isSupport } from "@/lib/admin/roles";
import { TERMS_VERSION } from "@/lib/legal";
import { TermsGate } from "@/features/legal/terms-gate";
import { getAvatarUrl } from "@/lib/data/avatar";
import { getAiKey } from "@/lib/ai/key";
import { env } from "@/lib/env";
import { getSettings } from "@/lib/settings";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser();
  const { lng } = await getT();

  // The page only asks for a notification refresh, at most once per 15 minutes per user, and does not wait for it. When
  // one was queued it is run right after the response (there is no always-on worker), so the queue never sits idle.
  const queued = enqueueJob("notifications.sync", { locale: lng === "bn" ? "bn" : "en" }, { minIntervalSeconds: 15 * 60 }).catch(() => undefined);
  after(() => drainIfQueued(queued, drainThrottled, (e) => console.error("[notifications.sync] drain failed:", e instanceof Error ? e.message : e)));

  // The AI menu item only shows when the assistant can answer: the admin has it on and a key is set (or the local stub is on).
  const showAi = (await getSettings()).features.ai && (env().AI_STUB || !!(await getAiKey(supabase)));

  const [profile, unread, avatarUrl] = await Promise.all([
    getProfile(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("is_read", false),
    getAvatarUrl(),
  ]);

  return (
    <TransactionFormProvider locale={lng} userId={user.id}>
      <AppShell name={profile?.full_name ?? user.email ?? ""} email={user.email ?? ""} unread={unread.count ?? 0} avatarUrl={avatarUrl} showAdmin={isSupport(profile)} showAi={showAi}>
        {children}
        {profile && profile.terms_version !== TERMS_VERSION && <TermsGate />}
      </AppShell>
    </TransactionFormProvider>
  );
}
