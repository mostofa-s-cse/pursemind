import { Fragment } from "react";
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

  const folderName = new Map(folders.map((f) => [f.id, f.name]));
  const showFolder = !trash && !params.folder;
  // Headings only when they say something: pinned notes on top, the rest under "Others".
  const hasPinned = !trash && notes.some((n) => n.pinned);
  const rows = notes.map((n, i) => ({ n, heading: hasPinned && (i === 0 || notes[i - 1].pinned !== n.pinned) ? (n.pinned ? t("list.pinned") : t("list.others")) : null }));

  return (
    <ul className="space-y-1">
      {rows.map(({ n, heading }) => {
        const active = n.id === selectedId;
        const folder = showFolder && n.folderId ? folderName.get(n.folderId) : undefined;
        return (
          <Fragment key={n.id}>
          {heading && <li aria-hidden="true" className="px-2 pb-0.5 pt-2 text-xs font-medium text-muted-foreground first:pt-0">{heading}</li>}
          <li className={cn("group flex items-start gap-1 rounded-xl border p-1 transition-colors", active ? "border-primary/25 bg-primary/8" : "border-transparent hover:bg-muted/60")}>
            <Link href={notesHref({ ...params, note: n.id })} aria-current={active ? "true" : undefined} className="min-w-0 flex-1 rounded-lg px-2.5 py-2">
              <span className="flex items-center gap-1.5">
                {n.pinned && <PinIcon className="size-3.5 shrink-0 text-muted-foreground" aria-label={t("list.pinned")} />}
                <span className="truncate font-medium">{n.title || t("untitled")}</span>
              </span>
              <span className="mt-0.5 block truncate text-sm text-muted-foreground">{n.preview || t("list.preview")}</span>
              <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground/80">
                {formatDate(new Date(n.updatedAt), lng, "short")}
                {folder && <span className="max-w-32 truncate rounded-full bg-muted px-2 py-0.5">{folder}</span>}
              </span>
            </Link>
            <NoteRowMenu note={{ id: n.id, pinned: n.pinned, folderId: n.folderId, deleted: trash }} folders={folders} params={params} open={active} />
          </li>
          </Fragment>
        );
      })}
    </ul>
  );
}
