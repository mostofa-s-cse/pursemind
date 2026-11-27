import type { Metadata } from "next";
import Link from "next/link";
import { TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { NotesShell } from "@/features/notes/notes-shell";
import { notesHref } from "@/features/notes/href";
import { getT } from "@/i18n/server";
import { getNote, listFolders, listNotes } from "@/lib/data/notes";
import { notesSearchSchema, parseSearch } from "@/lib/schemas/search";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.notes") };
}

export default async function NotesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = parseSearch(notesSearchSchema, await searchParams);
  const { t } = await getT("notes");
  const params = { folder: sp.folder, note: sp.note, q: sp.q, view: sp.view };
  const trash = sp.view === "trash";

  let data;
  try {
    // A selected note that cannot be opened is counted like the ones the list skipped; it never shows as an empty note.
    let selectedFailed = 0;
    const [folders, list, note] = await Promise.all([
      listFolders(),
      listNotes({ folderId: sp.folder, q: sp.q, trash }),
      sp.note ? getNote(sp.note).catch(() => ((selectedFailed = 1), null)) : Promise.resolve(null),
    ]);
    // A note opened from a stale link belongs to the other view (trashed vs live): show nothing selected.
    const selected = note && Boolean(note.deletedAt) === trash ? note : null;
    data = { folders, notes: list.notes, selected, unreadable: list.unreadable + selectedFailed };
  } catch (error) {
    // A wrong key or a damaged value must show an error, never an empty list that looks like lost notes.
    console.error("[notes] could not load", error instanceof Error ? error.name : error);
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("subtitle")} />
        <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 px-6 py-12 text-center">
          <TriangleAlertIcon className="size-8 text-destructive" aria-hidden="true" />
          <p className="font-medium">{t("loadError.title")}</p>
          <p className="max-w-sm text-sm text-muted-foreground">{t("loadError.body")}</p>
          <Button nativeButton={false} render={<Link href={notesHref({})} />}>
            {t("loadError.retry")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} titleClassName="sr-only sm:not-sr-only" />
      <NotesShell {...data} params={params} />
    </div>
  );
}
