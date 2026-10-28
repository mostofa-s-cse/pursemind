import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Server-rendered pager that keeps all other search params. */
export async function Pagination({
  page,
  pageSize,
  count,
  searchParams,
  basePath,
}: {
  page: number;
  pageSize: number;
  count: number;
  searchParams: Record<string, string | undefined>;
  basePath: string;
}) {
  const { t, lng } = await getT("common");
  const pages = Math.max(Math.ceil(count / pageSize), 1);
  if (pages <= 1) return null;

  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) if (v && k !== "page") sp.set(k, v);
    if (p > 1) sp.set("page", String(p));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const btn = "inline-flex h-9 items-center gap-1 rounded-lg border bg-card px-3 text-sm font-medium transition-colors hover:bg-muted";
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
      <Link href={href(page - 1)} aria-disabled={page <= 1} tabIndex={page <= 1 ? -1 : undefined} className={cn(btn, page <= 1 && "pointer-events-none opacity-40")}>
        <ChevronLeftIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
        {t("actions.back")}
      </Link>
      <p className="num text-sm text-muted-foreground">
        {formatNumber(page, lng, 0)} / {formatNumber(pages, lng, 0)}
      </p>
      <Link href={href(page + 1)} aria-disabled={page >= pages} tabIndex={page >= pages ? -1 : undefined} className={cn(btn, page >= pages && "pointer-events-none opacity-40")}>
        {t("actions.more")}
        <ChevronRightIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
      </Link>
    </nav>
  );
}
