"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useT } from "next-i18next/client";
import { ArrowLeftRightIcon, ArrowUpDownIcon, SearchIcon, TagIcon, WalletIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Account, Category } from "@/types/domain";
import { AppSelect } from "@/components/shared/app-select";
import { DatePicker } from "@/components/shared/date-picker";

export function TransactionFilters({
  accounts,
  categories,
  locale,
}: {
  accounts: Account[];
  categories: Category[];
  locale: string;
}) {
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
    sp.delete("after");
    router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
  };

  // Debounce typing so we don't hit the DB on every keystroke.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const id = setTimeout(() => update({ q: q.trim() || null }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const active = ["q", "account", "category", "type", "from", "to"].some((k) => params.get(k));
  const label = (c: Category) => (locale === "bn" && c.name_bn ? c.name_bn : c.name);
  const sort = `${params.get("sort") ?? "date"}:${params.get("dir") ?? "desc"}`;

  return (
    <div className="space-y-3 rounded-2xl border bg-card p-3 sm:p-4">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("transactions.searchPlaceholder")}
          aria-label={tc("actions.search")}
          className="h-10 ps-9"
        />
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        <AppSelect icon={WalletIcon} aria-label={t("transactions.account")} value={params.get("account") ?? ""} onValueChange={(v) => update({ account: v || null })}>
          <option value="">{t("transactions.allAccounts")}</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </AppSelect>
        <AppSelect icon={TagIcon} aria-label={t("transactions.category")} value={params.get("category") ?? ""} onValueChange={(v) => update({ category: v || null })}>
          <option value="">{t("transactions.allCategories")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {label(c)}
            </option>
          ))}
        </AppSelect>
        <AppSelect icon={ArrowLeftRightIcon} aria-label={t("transactions.type")} value={params.get("type") ?? ""} onValueChange={(v) => update({ type: v || null })}>
          <option value="">{t("transactions.allTypes")}</option>
          {(["income", "expense", "transfer", "adjustment"] as const).map((k) => (
            <option key={k} value={k}>
              {tc(`kind.${k}`)}
            </option>
          ))}
        </AppSelect>
        <DatePicker aria-label={tc("period.from")} placeholder={tc("period.from")} clearable value={params.get("from") ?? ""} max={params.get("to") ?? undefined} onChange={(v) => update({ from: v || null })} />
        <DatePicker aria-label={tc("period.to")} placeholder={tc("period.to")} clearable value={params.get("to") ?? ""} min={params.get("from") ?? undefined} onChange={(v) => update({ to: v || null })} />
        <AppSelect
          icon={ArrowUpDownIcon}
          aria-label={t("transactions.sort")}
          value={sort}
          onValueChange={(v) => {
            const [s, d] = v.split(":");
            update({ sort: s === "date" && d === "desc" ? null : s, dir: s === "date" && d === "desc" ? null : d });
          }}
        >
          <option value="date:desc">{t("transactions.sortNewest")}</option>
          <option value="date:asc">{t("transactions.sortOldest")}</option>
          <option value="amount:desc">{t("transactions.sortHighest")}</option>
          <option value="amount:asc">{t("transactions.sortLowest")}</option>
        </AppSelect>
      </div>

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
  );
}
