import { NotebookPenIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { getT } from "@/i18n/server";
import type { FolderItem, NoteFull, NoteListItem } from "@/lib/data/notes";
import { cn } from "@/lib/utils";
import { FolderList } from "./folder-list";
import { FolderMenu, NewFolderButton } from "./folder-dialog";
import { notesHref, type NotesParams } from "./href";
import { NewNoteButton } from "./new-note-button";
import { NoteEditorLoader } from "./note-editor-loader";
import { NoteList } from "./note-list";
import { NotesSearch } from "./notes-search";
import { TrashedNote } from "./trashed-note";

/**
 * Three panes on wide containers (folders, list, editor), two on medium (folders become chips above the list) and one
 * on phones: the list, or the editor when a note is open, with a back button.
 */
export async function NotesShell({ folders, notes, selected, params, unreadable = 0 }: { folders: FolderItem[]; notes: NoteListItem[]; selected: NoteFull | null; params: NotesParams; unreadable?: number }) {
  const { t } = await getT("notes");
  const trash = params.view === "trash";
  const folder = folders.find((f) => f.id === params.folder);
  const heading = trash ? t("folders.trash") : folder ? folder.name : params.folder === "none" ? t("folders.noFolder") : t("folders.all");

  return (
    <div className="grid min-h-[70dvh] gap-4 @4xl/main:grid-cols-[13rem_minmax(16rem,20rem)_minmax(0,1fr)] @2xl/main:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
      <div className={cn("flex min-w-0 flex-col gap-3 @4xl/main:contents", selected && "hidden @2xl/main:flex")}>
        <aside className="min-w-0 space-y-2 @4xl/main:col-start-1 @4xl/main:row-start-1">
          <FolderList folders={folders} params={params} />
          <NewFolderButton />
        </aside>

        <section aria-label={heading} className="flex min-w-0 flex-col gap-3 @2xl/main:col-start-1 @4xl/main:col-start-2 @4xl/main:row-start-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="truncate text-lg font-semibold">{heading}</h2>
            <div className="flex items-center gap-1">
              {folder && <FolderMenu folder={{ id: folder.id, name: folder.name }} />}
              {!trash && <NewNoteButton folderId={params.folder && params.folder !== "none" ? params.folder : undefined} />}
            </div>
          </div>
          {unreadable > 0 && (
            <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
              {t("list.unreadable", { count: unreadable })}
            </p>
          )}
          <NotesSearch key={`${params.folder ?? ""}${params.view ?? ""}`} params={params} />
          <NoteList notes={notes} folders={folders.map((f) => ({ id: f.id, name: f.name }))} params={params} selectedId={selected?.id} />
        </section>
      </div>

      <section aria-label={t("title")} className={cn("flex min-h-[60dvh] min-w-0 flex-col @2xl/main:col-start-2 @4xl/main:col-start-3 @2xl/main:row-start-1 @2xl/main:row-span-1", !selected && "hidden @2xl/main:flex")}>
        {selected ? (
          trash ? (
            <TrashedNote note={selected} params={params} />
          ) : (
            <NoteEditorLoader note={{ id: selected.id, rawTitle: selected.rawTitle, body: selected.body, version: selected.version, pinned: selected.pinned, updatedAt: selected.updatedAt, folderName: folders.find((f) => f.id === selected.folderId)?.name ?? null }} backHref={notesHref({ ...params, note: undefined })} />
          )
        ) : (
          <EmptyState icon={<NotebookPenIcon />} title={t("list.empty")} description={t("list.emptyHint")} className="flex-1" />
        )}
      </section>
    </div>
  );
}
