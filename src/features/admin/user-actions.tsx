"use client";

import { guard } from "@/lib/net/guard";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BanIcon, KeyRoundIcon, Loader2Icon, LogOutIcon, RotateCcwIcon, ShieldCheckIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ROLES } from "@/lib/admin/roles";
import type { ActionResult } from "@/types/domain";
import { changeUserRole, deleteUser, restoreUser, signOutUser, suspendUser, unsuspendUser } from "./actions";
import { AppSelect } from "@/components/shared/app-select";

type Target = { id: string; email: string; role: "user" | "support" | "admin"; suspended: boolean };
type Kind = "signout" | "role" | "suspend" | "unsuspend" | "delete" | "restore";

/** One labelled field with its error underneath. */
function FormField({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function UserActions({ target, isAdmin, isSelf, graceDays, deletionPurgeAt }: { target: Target; isAdmin: boolean; isSelf: boolean; graceDays: number; deletionPurgeAt: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState<Kind | null>(null);
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [role, setRole] = useState(target.role);
  const [reason, setReason] = useState("");
  const [password, setPassword] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");

  const close = () => {
    setOpen(null);
    setErrors({});
    setFormError(null);
    setPassword("");
    setReason("");
    setConfirmEmail("");
    setRole(target.role);
  };

  const run = (call: () => Promise<ActionResult<unknown>>, success: string, after?: () => void) =>
    startTransition(async () => {
      setErrors({});
      setFormError(null);
      const res = await guard(() => call());
      if (!res.ok) {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        setFormError(res.fieldErrors ? null : res.error);
        return;
      }
      toast.success(success);
      close();
      if (after) after();
      else router.refresh();
    });

  const locked = isSelf ? "You cannot do this to your own account." : target.role === "admin" ? "Change this admin's role first." : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="lg" disabled={isSelf} onClick={() => setOpen("signout")}>
          <LogOutIcon aria-hidden="true" />
          Sign out everywhere
        </Button>
        {isAdmin && (
          <>
            <Button variant="outline" size="lg" disabled={isSelf} onClick={() => setOpen("role")}>
              <ShieldCheckIcon aria-hidden="true" />
              Change role
            </Button>
            {deletionPurgeAt ? (
              <Button variant="outline" size="lg" onClick={() => setOpen("restore")}>
                <RotateCcwIcon aria-hidden="true" />
                Restore account
              </Button>
            ) : target.suspended ? (
              <Button variant="outline" size="lg" onClick={() => setOpen("unsuspend")}>
                <KeyRoundIcon aria-hidden="true" />
                Lift suspension
              </Button>
            ) : (
              <Button variant="outline" size="lg" disabled={!!locked} onClick={() => setOpen("suspend")}>
                <BanIcon aria-hidden="true" />
                Suspend
              </Button>
            )}
            {!deletionPurgeAt && (
              <Button variant="destructive" size="lg" disabled={!!locked} onClick={() => setOpen("delete")}>
                <Trash2Icon aria-hidden="true" />
                Delete user
              </Button>
            )}
          </>
        )}
      </div>
      {locked && isAdmin && <p className="text-xs text-muted-foreground">{locked}</p>}

      <Dialog open={open !== null} onOpenChange={(o) => !o && !pending && close()}>
        <DialogContent className="sm:max-w-md">
          {open === "signout" && (
            <form onSubmit={(e) => { e.preventDefault(); run(() => signOutUser({ userId: target.id }), "Signed out of all devices"); }} className="space-y-4">
              <DialogHeader>
                <DialogTitle>Sign out everywhere</DialogTitle>
                <DialogDescription>Ends every active session of {target.email}. They can sign in again with their password.</DialogDescription>
              </DialogHeader>
              {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" size="lg" disabled={pending} onClick={close}>Cancel</Button>
                <Button type="submit" size="lg" disabled={pending}>
                  {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
                  Sign out
                </Button>
              </DialogFooter>
            </form>
          )}

          {open === "role" && (
            <form onSubmit={(e) => { e.preventDefault(); run(() => changeUserRole({ userId: target.id, role, password }), "Role updated"); }} className="space-y-4">
              <DialogHeader>
                <DialogTitle>Change role</DialogTitle>
                <DialogDescription>Admins can manage users and platform settings. Support can look users up and sign them out. Neither can see financial records.</DialogDescription>
              </DialogHeader>
              <FormField id="role" label="Role" error={errors.role}>
                <AppSelect id="role" value={role} onValueChange={(v) => setRole(v as Target["role"])}>
                  {ROLES.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}
                </AppSelect>
              </FormField>
              <FormField id="role-password" label="Your password" error={errors.password}>
                <Input id="role-password" type="password" autoComplete="current-password" className="h-10" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} />
              </FormField>
              {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" size="lg" disabled={pending} onClick={close}>Cancel</Button>
                <Button type="submit" size="lg" disabled={pending || role === target.role}>
                  {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
                  Save role
                </Button>
              </DialogFooter>
            </form>
          )}

          {open === "suspend" && (
            <form onSubmit={(e) => { e.preventDefault(); run(() => suspendUser({ userId: target.id, reason }), "User suspended"); }} className="space-y-4">
              <DialogHeader>
                <DialogTitle>Suspend {target.email}</DialogTitle>
                <DialogDescription>They are signed out everywhere and cannot sign in until you lift the suspension. Their data is kept.</DialogDescription>
              </DialogHeader>
              <FormField id="reason" label="Reason (kept in the audit log)" error={errors.reason}>
                <Textarea id="reason" rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={!!errors.reason} />
              </FormField>
              {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" size="lg" disabled={pending} onClick={close}>Cancel</Button>
                <Button type="submit" variant="destructive" size="lg" disabled={pending || reason.trim().length < 3}>
                  {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
                  Suspend
                </Button>
              </DialogFooter>
            </form>
          )}

          {open === "unsuspend" && (
            <form onSubmit={(e) => { e.preventDefault(); run(() => unsuspendUser({ userId: target.id }), "Suspension lifted"); }} className="space-y-4">
              <DialogHeader>
                <DialogTitle>Lift suspension</DialogTitle>
                <DialogDescription>{target.email} will be able to sign in again.</DialogDescription>
              </DialogHeader>
              {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" size="lg" disabled={pending} onClick={close}>Cancel</Button>
                <Button type="submit" size="lg" disabled={pending}>
                  {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
                  Lift suspension
                </Button>
              </DialogFooter>
            </form>
          )}

          {open === "restore" && (
            <form onSubmit={(e) => { e.preventDefault(); run(() => restoreUser({ userId: target.id }), "Account restored"); }} className="space-y-4">
              <DialogHeader>
                <DialogTitle>Restore {target.email}</DialogTitle>
                <DialogDescription>Cancels the scheduled deletion. The account and all its data are untouched, and they can sign in again.</DialogDescription>
              </DialogHeader>
              {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" size="lg" disabled={pending} onClick={close}>Cancel</Button>
                <Button type="submit" size="lg" disabled={pending}>
                  {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
                  Restore account
                </Button>
              </DialogFooter>
            </form>
          )}

          {open === "delete" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(() => deleteUser({ userId: target.id, confirmEmail, password }), `Deletion scheduled. The account can be restored for ${graceDays} days.`);
              }}
              className="space-y-4"
            >
              <DialogHeader>
                <DialogTitle>Delete {target.email}</DialogTitle>
                <DialogDescription>
                  The account is suspended now and removed for good after {graceDays} days: every record and uploaded file goes. Until then you can restore it from this page. The action is logged.
                </DialogDescription>
              </DialogHeader>
              <FormField id="del-email" label={`Type ${target.email} to confirm`} error={errors.confirmEmail}>
                <Input id="del-email" autoComplete="off" className="h-10" value={confirmEmail} onChange={(e) => setConfirmEmail(e.target.value)} aria-invalid={!!errors.confirmEmail} />
              </FormField>
              <FormField id="del-password" label="Your password" error={errors.password}>
                <Input id="del-password" type="password" autoComplete="current-password" className="h-10" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} />
              </FormField>
              {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" size="lg" disabled={pending} onClick={close}>Cancel</Button>
                <Button type="submit" variant="destructive" size="lg" disabled={pending || !confirmEmail || !password}>
                  {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
                  Schedule deletion
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
