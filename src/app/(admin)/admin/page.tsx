import type { Metadata } from "next";
import { ActivityIcon, BriefcaseBusinessIcon, ShieldAlertIcon, UserCheckIcon, UserPlusIcon, UsersIcon, type LucideIcon } from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireSupport } from "@/lib/admin/guard";

export const metadata: Metadata = { title: "Overview" };

type Overview = {
  users_total: number;
  users_new_7d: number;
  users_active_7d: number;
  admins: number;
  support: number;
  suspended: number;
  jobs_queued: number;
  jobs_running: number;
  jobs_failed_24h: number;
};

const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });
const short = (id: string | null) => (id ? id.slice(0, 8) : "-");

export default async function AdminOverviewPage() {
  const { supabase } = await requireSupport();
  const [overview, activity] = await Promise.all([
    supabase.rpc("admin_overview"),
    supabase.from("admin_audit_log").select("id, action, actor_id, target_user_id, created_at, meta").neq("action", "user_viewed").order("created_at", { ascending: false }).limit(10),
  ]);
  const o = (overview.data ?? null) as Overview | null;

  const tiles: { label: string; value: number | undefined; hint?: string; icon: LucideIcon; tone?: string }[] = [
    { label: "Users", value: o?.users_total, hint: `${o?.admins ?? 0} admin, ${o?.support ?? 0} support`, icon: UsersIcon },
    { label: "New this week", value: o?.users_new_7d, icon: UserPlusIcon },
    { label: "Active this week", value: o?.users_active_7d, icon: UserCheckIcon },
    { label: "Suspended", value: o?.suspended, icon: ShieldAlertIcon, tone: o?.suspended ? "text-expense" : undefined },
    { label: "Jobs queued", value: o?.jobs_queued, hint: `${o?.jobs_running ?? 0} running`, icon: BriefcaseBusinessIcon },
    { label: "Jobs failed (24 h)", value: o?.jobs_failed_24h, icon: ActivityIcon, tone: o?.jobs_failed_24h ? "text-expense" : undefined },
  ];

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-muted-foreground">Counts only. Admins never see anyone&apos;s transactions, balances or notes.</p>
      </header>

      {overview.error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          Could not load the overview.
        </p>
      )}

      <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 sm:gap-4 @4xl/main:grid-cols-3">
        {tiles.map(({ label, value, hint, icon: Icon, tone }) => (
          <Card key={label}>
            <CardHeader>
              <CardDescription>{label}</CardDescription>
              <CardAction>
                <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
              </CardAction>
            </CardHeader>
            <CardContent>
              <p className={`num text-3xl font-semibold tracking-tight ${tone ?? ""}`}>{value ?? "-"}</p>
              {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
            </CardContent>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Recent admin activity</CardTitle>
          <CardDescription>Changes are recorded here and cannot be edited. Opening a user is logged too, but not listed here.</CardDescription>
        </CardHeader>
        <CardContent>
          {activity.data?.length ? (
            <ul className="divide-y text-sm">
              {activity.data.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
                  <span className="font-medium">{a.action.replaceAll("_", " ")}</span>
                  <span className="text-muted-foreground">
                    <code className="text-xs">{short(a.actor_id)}</code> to <code className="text-xs">{short(a.target_user_id)}</code>
                  </span>
                  <time className="text-xs text-muted-foreground" dateTime={a.created_at}>
                    {when.format(new Date(a.created_at))}
                  </time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nothing yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
