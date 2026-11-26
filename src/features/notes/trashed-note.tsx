import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getT } from "@/i18n/server";
import { plainText } from "@/lib/data/notes-core";
import type { NoteFull } from "@/lib/data/notes";
import { notesHref, type NotesParams } from "./href";
import { NoteRowMenu } from "./note-row-menu";

/** A note in Recently deleted: read-only text with Restore and Delete forever. */
export async function TrashedNote({ note, params }: { note: NoteFull; params: NotesParams }) {
  const { t } = await getT("notes");
  return (
    <article className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-card">
      <div className="flex items-center gap-2 border-b px-2 py-1.5">
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={notesHref({ ...params, note: undefined })} />} className="@2xl/main:hidden">
          <ArrowLeftIcon aria-hidden="true" />
          {t("backToList")}
        </Button>
        <div className="ms-auto">
          <NoteRowMenu note={{ id: note.id, pinned: note.pinned, folderId: note.folderId, deleted: true }} folders={[]} params={params} open />
        </div>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
        <h2 className="text-2xl font-semibold tracking-tight">{note.title || t("untitled")}</h2>
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">{plainText(note.body)}</p>
      </div>
    </article>
  );
}
