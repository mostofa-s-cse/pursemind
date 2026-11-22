"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useT } from "next-i18next/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { PERIODS, type Period } from "@/lib/dates";
import { DatePicker } from "@/components/shared/date-picker";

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
      <div role="group" aria-label={t("actions.filter")} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
        {PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={current === p}
            onClick={() => (p === "custom" ? push({ period: "custom", from: customFrom, to: customTo }) : push({ period: p, from: null, to: null }))}
            className={cn(
              "h-10 shrink-0 rounded-full border px-4 text-[0.85rem] font-semibold backdrop-blur-md transition-all duration-200 active:scale-95",
              current === p
                ? "border-primary bg-primary text-primary-foreground shadow-sm dark:border-primary"
                : "border-foreground/10 bg-foreground/[0.04] text-muted-foreground hover:text-foreground dark:border-white/10 dark:bg-white/[0.06]",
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
            <DatePicker id="range-from" value={customFrom} max={customTo} onChange={setCustomFrom} className="w-44" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="range-to" className="text-xs">{t("period.to")}</Label>
            <DatePicker id="range-to" value={customTo} min={customFrom} onChange={setCustomTo} className="w-44" />
          </div>
          <Button type="submit" size="lg">{t("actions.apply")}</Button>
        </form>
      )}
    </div>
  );
}
