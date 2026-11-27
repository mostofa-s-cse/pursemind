"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import type { EditorNote } from "./note-editor";

/** The editor (Tiptap and ProseMirror) is only fetched on /notes, never bundled with the other pages. */
const NoteEditor = dynamic(() => import("./note-editor"), {
  ssr: false,
  loading: () => (
    <div aria-hidden="true" className="flex-1 space-y-3 rounded-2xl border bg-card p-6">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
    </div>
  ),
});

export function NoteEditorLoader({ note, backHref }: { note: EditorNote; backHref: string }) {
  return <NoteEditor key={note.id} note={note} backHref={backHref} />;
}
