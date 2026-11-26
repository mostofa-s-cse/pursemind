"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { SearchIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { notesHref, type NotesParams } from "./href";

/** Search box: the term goes into the URL (debounced), the server filters the decrypted notes. */
export function NotesSearch({ params }: { params: NotesParams }) {
  const { t } = useT("notes");
  const router = useRouter();
  const [value, setValue] = useState(params.q ?? "");

  useEffect(() => {
    // Only a real change navigates: the effect also runs on mount (twice in StrictMode) and must not drop ?note=.
    if (value.trim() === (params.q ?? "")) return;
    const id = setTimeout(() => router.replace(notesHref({ ...params, note: undefined, q: value.trim() })), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="relative">
      <SearchIcon className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input type="search" value={value} maxLength={100} onChange={(e) => setValue(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="ps-9" />
    </div>
  );
}
