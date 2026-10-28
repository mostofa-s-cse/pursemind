"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useT } from "next-i18next/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { PERIODS, type Period } from "@/lib/dates";

/** URL-driven period filter (shareable, back-button friendly). Shared by dashboard and reports. */
export function PeriodFilter({ current, from, to }: { current: Period; from: string; to: string }) {
  const { t } = useT("common");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [customFrom, setCustomFrom] = useState(from);
  const [customTo, setCustomTo] = useState(to);

  const push = (next: Record<string, string | null>) => {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null) sp.delete(k);
      else sp.set(k, v);
    }
    sp.delete("after");
    router.push(`${pathname}?${sp.toString()}`, { scroll: false });
  };

  return (
    <div className="space-y-3">
      <div role="group" aria-label={t("actions.filter")} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={current === p}
            onClick={() => (p === "custom" ? push({ period: "custom", from: customFrom, to: customTo }) : push({ period: p, from: null, to: null }))}
            className={cn(
              "h-9 shrink-0 rounded-full border px-3.5 text-sm font-medium transition-colors",
              current === p
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {t(`period.${p}`)}
          </button>
        ))}
      </div>

      {current === "custom" && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            push({ period: "custom", from: customFrom, to: customTo });
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="range-from" className="text-xs">{t("period.from")}</Label>
            <Input id="range-from" type="date" value={customFrom} max={customTo} onChange={(e) => setCustomFrom(e.target.value)} className="h-9 w-40" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="range-to" className="text-xs">{t("period.to")}</Label>
            <Input id="range-to" type="date" value={customTo} min={customFrom} onChange={(e) => setCustomTo(e.target.value)} className="h-9 w-40" />
          </div>
          <Button type="submit" size="lg">{t("actions.apply")}</Button>
        </form>
      )}
    </div>
  );
}
