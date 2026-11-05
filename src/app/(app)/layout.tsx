import { after } from "next/server";
import { getT } from "@/i18n/server";
import { AppShell } from "@/components/layout/app-shell";
import { TransactionFormProvider } from "@/features/transactions/transaction-form";
import { listAccountOptions } from "@/lib/data/accounts";
import { listCategories } from "@/lib/data/categories";
import { getProfile, requireUser } from "@/lib/data/session";
import { drainIfQueued } from "@/lib/jobs/drain-if-queued";
import { enqueueJob } from "@/lib/jobs/enqueue";
import { drainThrottled } from "@/lib/jobs/serverless";
import { isSupport } from "@/lib/admin/roles";
import { TERMS_VERSION } from "@/lib/legal";
import { TermsGate } from "@/features/legal/terms-gate";
import { getAvatarUrl } from "@/lib/data/avatar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser();
  const { lng } = await getT();

  // The page only asks for a notification refresh, at most once per 15 minutes per user, and does not wait for it. When
  // one was queued it is run right after the response (there is no always-on worker), so the queue never sits idle.
  const queued = enqueueJob("notifications.sync", {}, { minIntervalSeconds: 15 * 60 }).catch(() => undefined);
  after(() => drainIfQueued(queued, drainThrottled, (e) => console.error("[notifications.sync] drain failed:", e instanceof Error ? e.message : e)));

  const [profile, accounts, categories, unread, avatarUrl] = await Promise.all([
    getProfile(),
    listAccountOptions(),
    listCategories(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("is_read", false),
    getAvatarUrl(),
  ]);

  return (
    <TransactionFormProvider accounts={accounts} categories={categories} locale={lng} userId={user.id}>
      <AppShell name={profile?.full_name ?? user.email ?? ""} email={user.email ?? ""} unread={unread.count ?? 0} avatarUrl={avatarUrl} showAdmin={isSupport(profile)}>
        {children}
        {profile && profile.terms_version !== TERMS_VERSION && <TermsGate />}
      </AppShell>
    </TransactionFormProvider>
  );
}
