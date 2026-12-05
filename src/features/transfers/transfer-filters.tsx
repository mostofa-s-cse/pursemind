"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useT } from "next-i18next/client";
import { SearchIcon, WalletIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppSelect } from "@/components/shared/app-select";
import { DatePicker } from "@/components/shared/date-picker";
import { resolveRange } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Account } from "@/types/domain";

/** Search, account and date filters for the transfers list. They live in the URL, so reload, back and shared links keep them. */
export function TransferFilters({ accounts }: { accounts: Account[] }) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const first = useRef(true);

  const update = (next: Record<string, string | null>) => {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    sp.delete("page"); // a new filter starts from the first page
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  // Debounce typing so the database is not hit on every keystroke.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const id = setTimeout(() => update({ q: q.trim() || null }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const active = ["q", "account", "from", "to"].some((k) => params.get(k));
  const preset = (p: "week" | "month") => {
    const r = resolveRange(p);
    return { ...r, on: from === r.from && to === r.to };
  };

  return (
    <div className="space-y-3 rounded-2xl border bg-card p-3 sm:p-4">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("transfers.searchPlaceholder")} aria-label={tc("actions.search")} className="h-10 ps-9" />
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        <AppSelect icon={WalletIcon} aria-label={t("transactions.account")} value={params.get("account") ?? ""} onValueChange={(v) => update({ account: v || null })} className="col-span-2 md:col-span-1">
          <option value="">{t("transactions.allAccounts")}</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </AppSelect>
        <DatePicker aria-label={tc("period.from")} placeholder={tc("period.from")} clearable value={from} max={to || undefined} onChange={(v) => update({ from: v || null })} />
        <DatePicker aria-label={tc("period.to")} placeholder={tc("period.to")} clearable value={to} min={from || undefined} onChange={(v) => update({ to: v || null })} />
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {(["week", "month"] as const).map((p) => {
          const r = preset(p);
          return (
            <button
              key={p}
              type="button"
              aria-pressed={r.on}
              onClick={() => update(r.on ? { from: null, to: null } : { from: r.from, to: r.to })}
              className={cn("rounded-full border px-3 py-1 text-xs transition-colors", r.on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted/60")}
            >
              {tc(`period.${p}`)}
            </button>
          );
        })}
        {active && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQ("");
              router.replace(pathname, { scroll: false });
            }}
          >
            <XIcon aria-hidden="true" />
            {tc("actions.clear")}
          </Button>
        )}
      </div>
    </div>
  );
}
