"use client";

import { guard } from "@/lib/net/guard";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { Loader2Icon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/shared/form";
import { deleteAccount } from "./actions";
import { deleteAccountSchema, type DeleteAccountInput } from "./schemas";

/**
 * Waits for the worker to finish. Once the account exists no more, the job's row is gone and the session is invalid,
 * so a 404, a redirect to /login or a non-JSON reply all mean "done".
 */
async function waitUntilDeleted(jobId: string): Promise<"deleted" | "failed" | "timeout"> {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1500));
    try {
      const res = await fetch(`/api/jobs/${jobId}`, { cache: "no-store" });
      if (!res.ok || !(res.headers.get("content-type") ?? "").includes("json")) return "deleted";
      const job = (await res.json()) as { status: string };
      if (job.status === "failed") return "failed";
      if (job.status === "succeeded") return "deleted";
    } catch {
      return "deleted";
    }
  }
  return "timeout";
}

export function DeleteAccount() {
  const { t } = useT("settings");
  const { t: tc } = useT("common");
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [working, setWorking] = useState(false);

  const { register, handleSubmit, setError, getValues, reset, formState: { errors } } = useForm<DeleteAccountInput>({
    resolver: zodResolver(deleteAccountSchema),
    defaultValues: { password: "", confirm: "" as never },
  });

  const submit = () =>
    startTransition(async () => {
      const res = await guard(() => deleteAccount(getValues()));
      if (!res.ok) {
        if (res.fieldErrors) for (const [f, m] of Object.entries(res.fieldErrors)) setError(f as keyof DeleteAccountInput, { message: m });
        else toast.error(tc(res.error));
        return;
      }
      setWorking(true);
      const outcome = await waitUntilDeleted(res.data!.jobId);
      if (outcome === "deleted") return void window.location.assign("/login?deleted=1");
      setWorking(false);
      toast.error(t(outcome === "timeout" ? "danger.queued" : "danger.failed"));
    });

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{t("danger.body")}</p>
      <p className="text-xs text-muted-foreground">
        <a href="/api/backup" download className="font-medium text-primary hover:underline">
          {t("danger.backupHint")}
        </a>
      </p>
      <Button type="button" variant="destructive" size="lg" onClick={() => { reset(); setOpen(true); }}>
        <Trash2Icon aria-hidden="true" />
        {t("danger.open")}
      </Button>

      <Dialog open={open} onOpenChange={(o) => !working && setOpen(o)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
            <DialogHeader>
              <DialogTitle>{t("danger.dialogTitle")}</DialogTitle>
              <DialogDescription>{t("danger.dialogBody")}</DialogDescription>
            </DialogHeader>
            <Field id="del-password" label={t("danger.passwordLabel")} error={errors.password?.message}>
              <Input id="del-password" type="password" autoComplete="current-password" className="h-10" aria-invalid={!!errors.password} disabled={working} {...register("password")} />
            </Field>
            <Field id="del-confirm" label={t("danger.confirmLabel")} error={errors.confirm?.message}>
              <Input id="del-confirm" autoComplete="off" className="h-10" placeholder="DELETE" aria-invalid={!!errors.confirm} disabled={working} {...register("confirm")} />
            </Field>
            {working && (
              <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
                {t("danger.deleting")}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" size="lg" disabled={working} onClick={() => setOpen(false)}>
                {tc("actions.cancel")}
              </Button>
              <Button type="submit" variant="destructive" size="lg" disabled={pending || working}>
                {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
                {t("danger.submit")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
