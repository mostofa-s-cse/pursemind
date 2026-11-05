"use client";

import { guard } from "@/lib/net/guard";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { toast } from "sonner";
import { KeyRoundIcon, Loader2Icon, ShieldCheckIcon, ShieldOffIcon, TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signOut } from "./actions";
import { confirmMfaEnrollment, removeMfa, startMfaEnrollment, verifyMfaCode } from "./mfa-actions";

/** Six-digit code box: numbers only, one-time-code autofill on phones. */
function CodeInput({ id, value, onChange, invalid }: { id: string; value: string; onChange: (v: string) => void; invalid?: boolean }) {
  return (
    <Input
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="\d{6}"
      maxLength={6}
      autoFocus
      aria-invalid={invalid}
      className="num h-12 text-center text-2xl tracking-[0.5em]"
      placeholder="••••••"
    />
  );
}

/** The sign-in step after the password, for accounts with an authenticator app. */
export function MfaCodeForm({ next }: { next?: string }) {
  const { t } = useT("auth");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await guard(() => verifyMfaCode(code, next));
      if (res?.error) {
        setError(res.error);
        setCode("");
      }
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="mfa-code">{t("mfa.code")}</Label>
        <CodeInput id="mfa-code" value={code} onChange={setCode} invalid={!!error} />
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {t(error)}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" className="h-11 w-full rounded-xl font-semibold" disabled={pending || code.length !== 6}>
        {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
        {t("mfa.submit")}
      </Button>
      <button type="button" onClick={() => signOut()} className="block w-full text-center text-sm text-muted-foreground hover:text-foreground">
        {t("mfa.signOut")}
      </button>
    </form>
  );
}

/**
 * Settings card: turn two-step sign-in on (scan a QR code, confirm with the first code) or off. Staff see it as
 * required and cannot remove it.
 */
export function MfaSettings({ factorId, required, isStaff }: { factorId: string | null; required: boolean; isStaff: boolean }) {
  const { t } = useT("settings");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [setup, setSetup] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  const begin = () =>
    startTransition(async () => {
      setError(null);
      const res = await guard(() => startMfaEnrollment());
      if (!res.ok) return void toast.error(t(res.error));
      setSetup(res.data!);
      setCode("");
    });

  const confirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!setup) return;
    startTransition(async () => {
      const res = await guard(() => confirmMfaEnrollment({ factorId: setup.factorId, code }));
      if (!res.ok) {
        setError(res.error);
        setCode("");
        return;
      }
      setSetup(null);
      toast.success(t("mfa.enabled"));
      router.refresh();
    });
  };

  const remove = () =>
    startTransition(async () => {
      if (!factorId) return;
      const res = await guard(() => removeMfa(factorId));
      if (!res.ok) return void toast.error(t(res.error));
      toast.success(t("mfa.disabled"));
      router.refresh();
    });

  return (
    <div id="mfa" className="scroll-mt-24 space-y-3 rounded-xl border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className={factorId ? "grid size-10 shrink-0 place-items-center rounded-xl bg-income/12 text-income" : "grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground"}>
            {factorId ? <ShieldCheckIcon className="size-5" aria-hidden="true" /> : <KeyRoundIcon className="size-5" aria-hidden="true" />}
          </span>
          <div>
            <p className="font-medium">{t("mfa.title")}</p>
            <p className="text-sm text-muted-foreground">{factorId ? t("mfa.onHint") : t("mfa.offHint")}</p>
          </div>
        </div>
        {factorId ? (
          !isStaff && (
            <Button variant="outline" disabled={pending} onClick={remove}>
              <ShieldOffIcon aria-hidden="true" />
              {t("mfa.turnOff")}
            </Button>
          )
        ) : (
          <Button disabled={pending} onClick={begin}>
            {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
            {t("mfa.turnOn")}
          </Button>
        )}
      </div>
      {required && !factorId && (
        <p role="status" className="flex items-start gap-3 rounded-xl border border-warning/35 bg-warning/10 px-3.5 py-3 text-sm leading-relaxed backdrop-blur-md">
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>{t("mfa.requiredForStaff")}</span>
        </p>
      )}

      <Dialog open={!!setup} onOpenChange={(o) => !o && !pending && setSetup(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={confirm} className="grid gap-5">
            <DialogHeader>
              <DialogTitle>{t("mfa.setupTitle")}</DialogTitle>
              <DialogDescription>{t("mfa.setupBody")}</DialogDescription>
            </DialogHeader>
            {setup && (
              <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-center">
                {/* eslint-disable-next-line @next/next/no-img-element -- data URL QR from the auth server */}
                <img src={setup.qr} alt={t("mfa.qrAlt")} width={160} height={160} loading="lazy" decoding="async" className="mx-auto size-40 rounded-lg bg-white p-2" />
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">{t("mfa.manual")}</p>
                  <code className="block break-all rounded-md bg-muted px-2 py-1.5 font-mono text-xs">{setup.secret}</code>
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="mfa-setup-code">{t("mfa.code")}</Label>
              <CodeInput id="mfa-setup-code" value={code} onChange={setCode} invalid={!!error} />
              {error && (
                <p role="alert" className="text-xs text-destructive">
                  {t(error)}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={pending} onClick={() => setSetup(null)}>
                {t("mfa.cancel")}
              </Button>
              <Button type="submit" disabled={pending || code.length !== 6}>
                {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
                {t("mfa.confirm")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
