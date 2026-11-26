import Link from "next/link";
import { NotebookPenIcon, PinIcon, SearchXIcon, Trash2Icon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { getT } from "@/i18n/server";
import { formatDate } from "@/lib/dates";
import type { NoteListItem } from "@/lib/data/notes";
import { cn } from "@/lib/utils";
import { notesHref, type NotesParams } from "./href";
import { NoteRowMenu } from "./note-row-menu";

export async function NoteList({ notes, folders, params, selectedId }: { notes: NoteListItem[]; folders: { id: string; name: string }[]; params: NotesParams; selectedId?: string }) {
  const { t, lng } = await getT("notes");
  const trash = params.view === "trash";

  if (notes.length === 0) {
    if (params.q) return <EmptyState icon={<SearchXIcon />} title={t("list.noResults")} className="py-10" />;
    if (trash) return <EmptyState icon={<Trash2Icon />} title={t("list.trashEmpty")} description={t("list.trashHint")} className="py-10" />;
    return <EmptyState icon={<NotebookPenIcon />} title={t("list.empty")} description={t("list.emptyHint")} className="py-10" />;
  }

  return (
    <ul className="space-y-1">
      {notes.map((n) => {
        const active = n.id === selectedId;
        return (
          <li key={n.id} className={cn("group flex items-start gap-1 rounded-xl border p-1 transition-colors", active ? "border-foreground/10 bg-muted" : "border-transparent hover:bg-muted/60")}>
            <Link href={notesHref({ ...params, note: n.id })} aria-current={active ? "true" : undefined} className="min-w-0 flex-1 rounded-lg px-2.5 py-2">
              <span className="flex items-center gap-1.5">
                {n.pinned && <PinIcon className="size-3.5 shrink-0 text-muted-foreground" aria-label={t("list.pinned")} />}
                <span className="truncate font-medium">{n.title || t("untitled")}</span>
              </span>
              <span className="mt-0.5 block truncate text-sm text-muted-foreground">{n.preview || t("list.preview")}</span>
              <span className="mt-1 block text-xs text-muted-foreground/80">{formatDate(new Date(n.updatedAt), lng, "short")}</span>
            </Link>
            <NoteRowMenu note={{ id: n.id, pinned: n.pinned, folderId: n.folderId, deleted: trash }} folders={folders} params={params} open={active} />
          </li>
        );
      })}
    </ul>
  );
}
