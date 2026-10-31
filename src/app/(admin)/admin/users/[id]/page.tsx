import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ArrowLeftIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UserActions } from "@/features/admin/user-actions";
import { getUserDetail } from "@/features/admin/data";
import { formatBytes, formatDate, formatDateTime } from "@/features/admin/format";
import { RoleBadge, StatusBadge } from "@/features/admin/status-badges";
import { requireSupport } from "@/lib/admin/guard";
import { idSchema } from "@/lib/schemas/common";
import { clientIp } from "@/lib/security/rate-limit";

export const metadata: Metadata = { title: "User" };

const COUNT_LABELS = {
  accounts: "Accounts",
  transactions: "Transactions",
  transfers: "Transfers",
  budgets: "Budgets",
  goals: "Savings goals",
  debts: "Debts",
  recurring: "Recurring",
} as const;

const EVENT_LABELS: Record<string, string> = {
  signup: "Signed up",
  login: "Signed in",
  logout_all: "Signed out of all devices",
  password_changed: "Changed password",
  export: "Exported a report",
  backup_download: "Downloaded a backup",
  restore: "Restored a backup",
};

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) notFound();
  const { supabase, user, isAdmin } = await requireSupport();
  const detail = await getUserDetail(supabase, parsed.data, clientIp(await headers()));
  if (!detail) notFound();
  const { data: deletion } = await supabase.rpc("admin_get_deletion", { p_user: parsed.data });
  const purgeAt = (deletion as { purge_at?: string | null } | null)?.purge_at ?? null;
  let graceDays = 30;
  if (isAdmin) {
    const { data: stored } = await supabase.rpc("admin_get_settings");
    const days = Number((stored as Record<string, { value?: { grace_days?: unknown } }> | null)?.deletion?.value?.grace_days);
    if (days === 15 || days === 30) graceDays = days;
  }

  return (
    <div className="space-y-6">
      <Link href="/admin/users" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
        All users
      </Link>

      <header className="flex flex-wrap items-center gap-3">
        <h1 className="break-all text-2xl font-semibold tracking-tight">{detail.email}</h1>
        <RoleBadge role={detail.role} />
        <StatusBadge user={detail} />
      </header>

      {purgeAt && (
        <p role="status" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          Scheduled for deletion. The account and all its data are removed for good on {formatDateTime(purgeAt)}. Until then an admin can restore it.
        </p>
      )}
      {detail.suspended_at && !purgeAt && (
        <p role="status" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          Suspended on {formatDateTime(detail.suspended_at)}: {detail.suspended_reason}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              {[
                ["Name", detail.full_name ?? "-"],
                ["Language", detail.locale === "bn" ? "Bangla" : "English"],
                ["Currency", detail.currency],
                ["Joined", formatDate(detail.created_at)],
                ["Email confirmed", detail.email_confirmed_at ? formatDateTime(detail.email_confirmed_at) : "Not yet"],
                ["Last sign-in", formatDateTime(detail.last_sign_in_at)],
                ["Active sessions", String(detail.active_sessions)],
              ].map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="break-words font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Usage</CardTitle>
            <CardDescription>Counts only. No amounts, notes or receipts.</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              {(Object.keys(COUNT_LABELS) as (keyof typeof COUNT_LABELS)[]).map((k) => (
                <div key={k} className="flex items-baseline justify-between gap-2">
                  <dt className="text-muted-foreground">{COUNT_LABELS[k]}</dt>
                  <dd className="num font-medium">{detail.counts[k]}</dd>
                </div>
              ))}
              <div className="col-span-2 flex items-baseline justify-between gap-2 border-t pt-2">
                <dt className="text-muted-foreground">Uploaded files</dt>
                <dd className="num font-medium">
                  {detail.files.count} ({formatBytes(detail.files.bytes)})
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Actions</CardTitle>
          <CardDescription>Every action here is written to the admin audit log.</CardDescription>
        </CardHeader>
        <CardContent>
          <UserActions
            target={{ id: detail.id, email: detail.email, role: detail.role, suspended: !!detail.suspended_at }}
            isAdmin={isAdmin}
            isSelf={detail.id === user.id}
            graceDays={graceDays}
            deletionPurgeAt={purgeAt}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent security events</CardTitle>
          <CardDescription>Sign-ins and sensitive actions the user took.</CardDescription>
        </CardHeader>
        <CardContent>
          {detail.recent_events.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing recorded.</p>
          ) : (
            <ul className="divide-y text-sm">
              {detail.recent_events.map((e, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
                  <span className="font-medium">{EVENT_LABELS[e.event] ?? e.event}</span>
                  <span className="text-xs text-muted-foreground">{e.ip ?? "unknown IP"}</span>
                  <time className="text-xs text-muted-foreground" dateTime={e.created_at}>
                    {formatDateTime(e.created_at)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
