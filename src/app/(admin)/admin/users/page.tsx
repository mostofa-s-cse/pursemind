import type { Metadata } from "next";
import Link from "next/link";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listUsers } from "@/features/admin/data";
import { formatDate, formatDateTime } from "@/features/admin/format";
import { RoleBadge, StatusBadge } from "@/features/admin/status-badges";
import { userListSearchSchema } from "@/features/admin/schemas";
import { requireSupport } from "@/lib/admin/guard";
import { parseSearch } from "@/lib/schemas/search";

export const metadata: Metadata = { title: "Users" };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase } = await requireSupport();
  const { q, after } = parseSearch(userListSearchSchema, await searchParams);
  const { rows, next } = await listUsers(supabase, { q, after });
  const href = (cursor?: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (cursor) p.set("after", cursor);
    const s = p.toString();
    return s ? `/admin/users?${s}` : "/admin/users";
  };

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
        <p className="text-sm text-muted-foreground">Account details and counts. Financial records are never shown here.</p>
      </header>

      <form method="get" role="search" className="flex max-w-md gap-2">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input name="q" defaultValue={q} placeholder="Search email or name" aria-label="Search users" className="h-10 ps-9" maxLength={100} />
        </div>
        <Button type="submit" size="lg" className="h-10">
          Search
        </Button>
        {q && (
          <Button variant="ghost" size="lg" className="h-10" nativeButton={false} render={<Link href="/admin/users" />}>
            Clear
          </Button>
        )}
      </form>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead className="hidden sm:table-cell">Role</TableHead>
                <TableHead className="hidden sm:table-cell">Status</TableHead>
                <TableHead className="hidden md:table-cell">Joined</TableHead>
                <TableHead className="hidden lg:table-cell">Last sign-in</TableHead>
                <TableHead className="text-end">Accounts</TableHead>
                <TableHead className="hidden text-end md:table-cell">Transactions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    {q ? "No users match that search." : "No users yet."}
                  </TableCell>
                </TableRow>
              )}
              {rows.map((u) => (
                <TableRow key={u.user_id}>
                  <TableCell>
                    <Link href={`/admin/users/${u.user_id}`} className="block font-medium hover:underline">
                      {u.email}
                    </Link>
                    {u.full_name && <span className="text-xs text-muted-foreground">{u.full_name}</span>}
                    {/* On phones the role and status columns are hidden; show them under the name instead. */}
                    <span className="mt-1.5 flex flex-wrap gap-1.5 sm:hidden">
                      <RoleBadge role={u.role} />
                      <StatusBadge user={u} />
                    </span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <RoleBadge role={u.role} />
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <StatusBadge user={u} />
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">{formatDate(u.created_at)}</TableCell>
                  <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">{formatDateTime(u.last_sign_in_at)}</TableCell>
                  <TableCell className="num text-end">{u.accounts_count}</TableCell>
                  <TableCell className="num hidden text-end md:table-cell">{u.transactions_count}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <div className="flex items-center justify-between text-sm">
        {after ? (
          <Link href={href()} className="font-medium text-primary hover:underline">
            Back to newest
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={href(next)} className="font-medium text-primary hover:underline">
            Older users
          </Link>
        )}
      </div>
    </div>
  );
}
