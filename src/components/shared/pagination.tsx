import Link from "next/link";
import { ChevronRightIcon, ChevronsLeftIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { cn } from "@/lib/utils";

/** Keyset pager: "older" moves forward through the cursor, "newest" resets. Keeps all other search params. */
export async function CursorPager({
  nextCursor,
  isFirstPage,
  searchParams,
  basePath,
}: {
  nextCursor: string | null;
  isFirstPage: boolean;
  searchParams: Record<string, string | undefined>;
  basePath: string;
}) {
  const { t } = await getT("common");
  if (!nextCursor && isFirstPage) return null;

  const href = (after: string | null) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) if (v && k !== "after") sp.set(k, v);
    if (after) sp.set("after", after);
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const btn = "inline-flex h-9 items-center gap-1 rounded-lg border bg-card px-3 text-sm font-medium transition-colors hover:bg-muted";
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
      {isFirstPage ? (
        <span />
      ) : (
        <Link href={href(null)} className={btn}>
          <ChevronsLeftIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
          {t("actions.newest")}
        </Link>
      )}
      {nextCursor && (
        <Link href={href(nextCursor)} rel="next" className={cn(btn)}>
          {t("actions.older")}
          <ChevronRightIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
        </Link>
      )}
    </nav>
  );
}
