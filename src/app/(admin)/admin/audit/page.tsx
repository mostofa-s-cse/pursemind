import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { pageAudit } from "@/features/admin/data";
import { formatDateTime } from "@/features/admin/format";
import { AUDIT_ACTIONS, auditSearchSchema } from "@/features/admin/schemas";
import { requireSupport } from "@/lib/admin/guard";
import { clampPage } from "@/lib/schemas/pagination";
import { redirect } from "next/navigation";
import { parseSearch } from "@/lib/schemas/search";
import { AppSelect } from "@/components/shared/app-select";

export const metadata: Metadata = { title: "Audit log" };

const label = (action: string) => action.replaceAll("_", " ");
const short = (id: string | null) => (id ? id.slice(0, 8) : "-");

/** A change is shown as "key: from to"; anything else as compact JSON, cut short. */
function detail(meta: Record<string, unknown>): string {
  const json = JSON.stringify(meta);
  if (!json || json === "{}") return "";
  return json.length > 160 ? `${json.slice(0, 160)}...` : json;
}

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase } = await requireSupport();
  const { action, user, page, size } = parseSearch(auditSearchSchema, await searchParams);
  const { rows, total } = await pageAudit(supabase, { action, user, page, size });
  const last = clampPage(page, size, total);
  if (total > 0 && page !== last) {
    const qs = new URLSearchParams({ ...(action ? { action } : {}), ...(user ? { user } : {}), ...(size !== 25 ? { size: String(size) } : {}), page: String(last) });
    redirect(`/admin/audit?${qs}`);
  }

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
        <p className="text-sm text-muted-foreground">Every admin action, newest first. Entries cannot be edited or deleted. Opening a user is logged too and hidden unless you pick it below.</p>
      </header>

      <form method="get" className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <label htmlFor="audit-action" className="text-sm font-medium">
            Action
          </label>
          <AppSelect id="audit-action" name="action" defaultValue={action ?? ""} className="min-w-52">
            <option value="">All except user views</option>
            {AUDIT_ACTIONS.map((a) => (
              <option key={a} value={a}>
                {label(a)}
              </option>
            ))}
          </AppSelect>
        </div>
        {user && <input type="hidden" name="user" value={user} />}
        <Button type="submit" size="lg" className="h-10">
          Filter
        </Button>
        {(action || user) && (
          <Button variant="ghost" size="lg" className="h-10" nativeButton={false} render={<Link href="/admin/audit" />}>
            Clear
          </Button>
        )}
      </form>
      {user && (
        <p className="text-sm text-muted-foreground">
          Showing actions by or on <code className="text-xs">{user}</code>.
        </p>
      )}

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>By</TableHead>
                <TableHead>On</TableHead>
                <TableHead className="hidden md:table-cell">IP</TableHead>
                <TableHead className="hidden lg:table-cell">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    Nothing recorded.
                  </TableCell>
                </TableRow>
              )}
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    <time dateTime={r.created_at}>{formatDateTime(r.created_at)}</time>
                  </TableCell>
                  <TableCell className="font-medium">{label(r.action)}</TableCell>
                  <TableCell>
                    {r.actor_id ? (
                      <Link href={`/admin/audit?user=${r.actor_id}`} className="font-mono text-xs underline-offset-2 hover:underline">
                        {short(r.actor_id)}
                      </Link>
                    ) : (
                      <span className="text-xs text-muted-foreground">system</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {r.target_user_id ? (
                      <Link href={`/admin/users/${r.target_user_id}`} className="font-mono text-xs underline-offset-2 hover:underline">
                        {short(r.target_user_id)}
                      </Link>
                    ) : (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden font-mono text-xs text-muted-foreground md:table-cell">{r.ip ?? "-"}</TableCell>
                  <TableCell className="hidden max-w-72 break-all font-mono text-xs text-muted-foreground lg:table-cell">{detail(r.meta)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      {total > 0 && <DataTablePagination page={page} size={size} total={total} />}
    </div>
  );
}
