"use client";

import { guard } from "@/lib/net/guard";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { toast } from "sonner";
import { FileTextIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { signOut } from "@/features/auth/actions";
import { acceptCurrentTerms } from "./actions";

/**
 * Shown over the app when the user has not accepted the current Terms version (new rules, or an account created
 * before consent was recorded). It cannot be dismissed: accept, or sign out.
 */
export function TermsGate() {
  const { t } = useT("common");
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const [pending, startTransition] = useTransition();

  const accept = () =>
    startTransition(async () => {
      const res = await guard(() => acceptCurrentTerms());
      if (!res.ok) return void toast.error(t(res.error));
      router.refresh();
    });

  return (
    <Dialog open disablePointerDismissal onOpenChange={() => undefined}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <span className="mb-1 grid size-11 place-items-center rounded-xl bg-primary/12 text-primary">
            <FileTextIcon className="size-5" aria-hidden="true" />
          </span>
          <DialogTitle>{t("termsGate.title")}</DialogTitle>
          <DialogDescription>{t("termsGate.body")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href="/terms" target="_blank" className="rounded-lg border px-3 py-1.5 font-medium hover:bg-muted">{t("termsGate.terms")}</Link>
          <Link href="/privacy" target="_blank" className="rounded-lg border px-3 py-1.5 font-medium hover:bg-muted">{t("termsGate.privacy")}</Link>
        </div>
        <div className="flex items-start gap-2.5">
          <Checkbox id="terms-gate" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} className="mt-0.5" />
          <Label htmlFor="terms-gate" className="text-sm font-normal leading-snug text-muted-foreground">{t("termsGate.agree")}</Label>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={pending} onClick={() => signOut()}>{t("actions.signOut")}</Button>
          <Button type="button" disabled={!agreed || pending} onClick={accept}>
            {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
            {t("termsGate.accept")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
