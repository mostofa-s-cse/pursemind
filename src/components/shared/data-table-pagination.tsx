"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useT } from "next-i18next/client";
import { ChevronLeftIcon, ChevronRightIcon, ChevronsLeftIcon, ChevronsRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppSelect } from "@/components/shared/app-select";
import { formatNumber } from "@/lib/money";
import { PAGE_SIZES } from "@/lib/schemas/pagination";

/**
 * shadcn data-table style footer for server-paged lists. Reads and writes `page` and `size` in the URL (other params
 * are kept), so the page itself fetches only the rows it shows and the browser back button works.
 */
export function DataTablePagination({ page, size, total }: { page: number; size: number; total: number }) {
  const { t, i18n } = useT("common");
  const lng = i18n.language;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  // Everything fits on the smallest page size, so there is nothing to page through or resize.
  if (total <= PAGE_SIZES[0]) return null;
  const pages = Math.max(1, Math.ceil(total / size));
  const from = total === 0 ? 0 : (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  const n = (v: number) => formatNumber(v, lng, 0);

  const go = (next: { page?: number; size?: number }) => {
    const sp = new URLSearchParams(params);
    const p = next.page ?? page;
    const s = next.size ?? size;
    if (p > 1) sp.set("page", String(p));
    else sp.delete("page");
    if (s !== PAGE_SIZES[1]) sp.set("size", String(s));
    else sp.delete("size");
    sp.delete("after");
    const qs = sp.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <nav aria-label={t("table.pagination")} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-1 text-sm">
      <p className="text-muted-foreground">{t("table.showing", { from: n(from), to: n(to), total: n(total) })}</p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <div className="flex items-center gap-2">
          <span className="whitespace-nowrap text-muted-foreground max-sm:hidden">{t("table.rowsPerPage")}</span>
          <AppSelect aria-label={t("table.rowsPerPage")} value={String(size)} onValueChange={(v) => go({ size: Number(v), page: 1 })} className="h-9 w-20">
            {PAGE_SIZES.map((s) => (
              <option key={s} value={String(s)}>
                {n(s)}
              </option>
            ))}
          </AppSelect>
        </div>
        <span className="whitespace-nowrap font-medium">{t("table.pageOf", { page: n(page), pages: n(pages) })}</span>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" className="size-9 max-sm:hidden" disabled={page <= 1} onClick={() => go({ page: 1 })} aria-label={t("table.first")}>
            <ChevronsLeftIcon className="rtl:rotate-180" />
          </Button>
          <Button variant="outline" size="icon" className="size-9" disabled={page <= 1} onClick={() => go({ page: page - 1 })} aria-label={t("table.previous")}>
            <ChevronLeftIcon className="rtl:rotate-180" />
          </Button>
          <Button variant="outline" size="icon" className="size-9" disabled={page >= pages} onClick={() => go({ page: page + 1 })} aria-label={t("table.next")}>
            <ChevronRightIcon className="rtl:rotate-180" />
          </Button>
          <Button variant="outline" size="icon" className="size-9 max-sm:hidden" disabled={page >= pages} onClick={() => go({ page: pages })} aria-label={t("table.last")}>
            <ChevronsRightIcon className="rtl:rotate-180" />
          </Button>
        </div>
      </div>
    </nav>
  );
}
