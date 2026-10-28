import { Badge } from "@/components/ui/badge";
import { userStatus } from "./format";

export function RoleBadge({ role }: { role: string }) {
  if (role === "user") return <span className="text-xs text-muted-foreground">User</span>;
  return <Badge variant={role === "admin" ? "default" : "secondary"}>{role === "admin" ? "Admin" : "Support"}</Badge>;
}

export function StatusBadge({ user }: { user: { suspended_at: string | null; email_confirmed_at: string | null } }) {
  const s = userStatus(user);
  if (s === "suspended") return <Badge variant="destructive">Suspended</Badge>;
  if (s === "unconfirmed") return <Badge variant="outline">Unconfirmed</Badge>;
  return <span className="text-xs text-income">Active</span>;
}
