"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { CheckIcon, Loader2Icon, SlidersHorizontalIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { saveDashboardWidgets } from "./actions";
import { WIDGET_IDS, type WidgetId } from "./widgets";

type Status = "idle" | "saving" | "saved";

/**
 * A button that opens a dialog with one switch per dashboard widget. Every switch saves at once (to the account, so the
 * layout follows the user to every device) and the dashboard behind the dialog updates as you go. If a save fails the
 * switch goes back and an error is shown. Saves are sent one after another, so the last click always wins.
 */
export function DashboardCustomize({ hidden: saved }: { hidden: WidgetId[] }) {
  const { t } = useT("finance");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState<Set<WidgetId>>(new Set(saved));
  const [status, setStatus] = useState<Status>("idle");
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const inflight = useRef(0);
  // What the server is known to have: a failed save puts the switches back to this.
  const confirmed = useRef<Set<WidgetId>>(new Set(saved));

  const apply = (next: Set<WidgetId>) => {
    setHidden(next);
    setStatus("saving");
    inflight.current += 1;
    queue.current = queue.current.then(async () => {
      const res = await saveDashboardWidgets({ hidden: WIDGET_IDS.filter((id) => next.has(id)) });
      inflight.current -= 1;
      if (res.ok) {
        confirmed.current = next;
        router.refresh();
      } else {
        toast.error(t("dashboard.customize.failed"));
        if (inflight.current === 0) setHidden(new Set(confirmed.current));
      }
      if (inflight.current === 0) setStatus(res.ok ? "saved" : "idle");
    });
  };

  const toggle = (id: WidgetId, shown: boolean) => {
    const next = new Set(hidden);
    if (shown) next.delete(id);
    else next.add(id);
    apply(next);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setHidden(new Set(saved));
          confirmed.current = new Set(saved);
          setStatus("idle");
        }
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button variant="outline" size="lg" aria-label={t("dashboard.customize.button")}>
            <SlidersHorizontalIcon aria-hidden="true" />
            <span className="max-sm:sr-only">{t("dashboard.customize.button")}</span>
          </Button>
        }
      />
      <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-md max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-[1.75rem] max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] max-sm:data-open:slide-in-from-bottom-full">
        <span aria-hidden="true" className="mx-auto -mt-2 h-1 w-10 rounded-full bg-muted-foreground/30 sm:hidden" />
        <DialogHeader>
          <DialogTitle>{t("dashboard.customize.title")}</DialogTitle>
          <DialogDescription>{t("dashboard.customize.description")}</DialogDescription>
        </DialogHeader>

        <ul className="-mx-1 divide-y">
          {WIDGET_IDS.map((id) => (
            <li key={id}>
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg px-1 py-3 text-sm">
                <span>{t(`dashboard.customize.widgets.${id}`)}</span>
                <Switch checked={!hidden.has(id)} onCheckedChange={(shown) => toggle(id, shown)} aria-label={t(`dashboard.customize.widgets.${id}`)} />
              </label>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">{t("dashboard.customize.always")}</p>

        <DialogFooter className="items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={() => apply(new Set())} disabled={hidden.size === 0}>
              {t("dashboard.customize.reset")}
            </Button>
            <span role="status" aria-live="polite" className="flex min-w-20 items-center gap-1.5 text-xs text-muted-foreground">
              {status === "saving" && (
                <>
                  <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
                  {t("dashboard.customize.saving")}
                </>
              )}
              {status === "saved" && (
                <>
                  <CheckIcon className="size-3.5 text-income" aria-hidden="true" />
                  {t("dashboard.customize.saved")}
                </>
              )}
            </span>
          </div>
          <Button type="button" onClick={() => setOpen(false)}>
            {t("dashboard.customize.done")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
