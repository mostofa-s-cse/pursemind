import Link from "next/link";
import { FolderIcon, NotebookIcon, Trash2Icon } from "lucide-react";
import { getT } from "@/i18n/server";
import { cn } from "@/lib/utils";
import type { FolderItem } from "@/lib/data/notes";
import { notesHref, type NotesParams } from "./href";

/** Chips in a scrolling row on narrow containers, a vertical list on wide ones. */
export async function FolderList({ folders, params }: { folders: FolderItem[]; params: NotesParams }) {
  const { t } = await getT("notes");
  const inTrash = params.view === "trash";
  const item = (active: boolean) =>
    cn(
      "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors @4xl/main:rounded-xl @4xl/main:border-transparent @4xl/main:px-3 @4xl/main:py-2",
      active ? "border-primary/25 bg-primary/8 font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
    );

  return (
    <nav aria-label={t("folders.title")} className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 @4xl/main:mx-0 @4xl/main:flex-col @4xl/main:gap-1 @4xl/main:overflow-visible @4xl/main:rounded-2xl @4xl/main:border @4xl/main:bg-card @4xl/main:p-2">
      <Link href={notesHref({})} aria-current={!inTrash && !params.folder ? "page" : undefined} className={item(!inTrash && !params.folder)}>
        <NotebookIcon className="size-4" aria-hidden="true" />
        {t("folders.all")}
      </Link>
      {folders.map((f) => {
        const active = !inTrash && params.folder === f.id;
        return (
          <Link key={f.id} href={notesHref({ folder: f.id })} aria-current={active ? "page" : undefined} className={item(active)}>
            <FolderIcon className="size-4" aria-hidden="true" />
            <span className="max-w-40 truncate @4xl/main:max-w-none @4xl/main:flex-1">{f.name}</span>
            <span className="text-xs tabular-nums opacity-70">{f.count}</span>
          </Link>
        );
      })}
      <Link href={notesHref({ view: "trash" })} aria-current={inTrash ? "page" : undefined} className={cn(item(inTrash), "@4xl/main:mt-2")}>
        <Trash2Icon className="size-4" aria-hidden="true" />
        {t("folders.trash")}
      </Link>
    </nav>
  );
}
