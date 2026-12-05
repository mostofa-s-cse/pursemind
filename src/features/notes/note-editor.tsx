"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { useT } from "next-i18next/client";
import { ArrowLeftIcon, CheckIcon, Loader2Icon, PinIcon, TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { guard } from "@/lib/net/guard";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/dates";
import { saveNote, setNotePinned } from "./actions";
import { EditorToolbar } from "./editor-toolbar";
import { NOTE_TITLE_MAX } from "./schemas";
import { useAutosave } from "./use-autosave";

export type EditorNote = { id: string; rawTitle: string; body: unknown; version: number; pinned: boolean; updatedAt: string; folderName: string | null };

/**
 * The note editor. Keyed by note id in the parent, so switching notes mounts a fresh editor: the props are only read
 * once. After that the editor owns the text and the version number; the server's page refresh after each save must not
 * (and does not) reset what the person is typing.
 */
export default function NoteEditor({ note, backHref }: { note: EditorNote; backHref: string }) {
  const { t, i18n } = useT("notes");
  const lng = i18n.language;
  const { t: tc } = useT("common");
  const titleRef = useRef(note.rawTitle);
  const versionRef = useRef(note.version);
  // The document as last saved (or as first loaded): a transaction that leaves it unchanged must not cost a save.
  const savedJson = useRef<string | null>(null);
  const [title, setTitle] = useState(note.rawTitle);
  const [conflict, setConflict] = useState(false);
  const [pinned, setPinned] = useState(note.pinned);
  const [pinning, startPin] = useTransition();
  const togglePin = () => {
    const next = !pinned;
    setPinned(next);
    startPin(async () => {
      const res = await guard(() => setNotePinned(note.id, next));
      if (!res.ok) {
        setPinned(!next);
        toast.error(tc(res.error.replace(/^common:/, "")));
      }
    });
  };

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit, TaskList, TaskItem.configure({ nested: true })],
    content: note.body as object,
    editorProps: {
      attributes: { class: "note-prose min-h-[40dvh] px-4 py-3 outline-none sm:px-6", "aria-label": t("bodyPlaceholder") },
    },
    onCreate: ({ editor: e }) => {
      savedJson.current = JSON.stringify(e.getJSON());
    },
    // onTransaction rather than onUpdate: ticking a checklist item changes the document but does not call onUpdate.
    onTransaction: ({ editor: e, transaction }) => {
      if (transaction.docChanged && JSON.stringify(e.getJSON()) !== savedJson.current) autosave.schedule();
    },
    onBlur: () => void autosave.flush(),
  });

  const autosave = useAutosave({
    delayMs: 800,
    onAbandoned: () => toast.error(t("status.lostOnLeave")),
    save: async () => {
      if (!editor) return { ok: true };
      // A JSON round trip makes plain objects: ProseMirror builds node attrs without a prototype, and the server action
      // transport silently drops such objects (a ticked checkbox or a heading level would be saved without its attrs).
      const sent = JSON.stringify(editor.getJSON());
      const body = JSON.parse(sent) as object;
      const res = await guard(() => saveNote({ id: note.id, version: versionRef.current, title: titleRef.current, body }));
      if (res.ok) {
        savedJson.current = sent;
        if (res.data) versionRef.current = res.data.version;
        return { ok: true };
      }
      if (res.error === "notes:errors.conflict") {
        // Read only from now on: a stale tab must neither keep accepting text nor overwrite the newer note.
        editor.setEditable(false);
        setConflict(true);
        return { ok: false, stop: true };
      }
      if (res.error === "errors.notFound") {
        // The note is gone (trashed or deleted somewhere else): retrying would never succeed.
        toast.error(tc("errors.notFound"));
        return { ok: false, stop: true };
      }
      return { ok: false };
    },
  });

  const status = autosave.state;
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-card">
      <div className="flex items-center gap-2 border-b px-2 py-1.5">
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={backHref} />} className="@2xl/main:hidden">
          <ArrowLeftIcon aria-hidden="true" />
          {t("backToList")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={togglePin}
          disabled={pinning || conflict}
          aria-pressed={pinned}
          aria-label={pinned ? t("list.unpinNote") : t("list.pinNote")}
          className={cn(pinned && "text-primary")}
        >
          <PinIcon className={cn(pinned && "fill-current")} aria-hidden="true" />
          {pinned ? t("list.pinned") : t("menu.pin")}
        </Button>
        <p role="status" aria-live="polite" className={cn("ms-auto flex items-center gap-1.5 px-2 text-xs", status === "error" ? "text-destructive" : "text-muted-foreground")}>
          {status === "saving" && (
            <>
              <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
              {t("status.saving")}
            </>
          )}
          {status === "saved" && (
            <>
              <CheckIcon className="size-3.5" aria-hidden="true" />
              {t("status.saved")}
            </>
          )}
          {status === "error" && !conflict && (
            <>
              <TriangleAlertIcon className="size-3.5" aria-hidden="true" />
              {t("status.error")}
            </>
          )}
        </p>
      </div>

      {conflict && (
        <div role="alert" className="flex flex-wrap items-center gap-3 border-b bg-warning/12 px-4 py-3 text-sm">
          <TriangleAlertIcon className="size-4 shrink-0 text-warning" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{t("conflict.title")}</p>
            <p className="text-muted-foreground">{t("conflict.body")}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
            {t("conflict.reload")}
          </Button>
        </div>
      )}

      <div className="px-4 pt-4 sm:px-6">
        <input
          value={title}
          maxLength={NOTE_TITLE_MAX}
          placeholder={t("titlePlaceholder")}
          aria-label={t("titlePlaceholder")}
          disabled={conflict}
          onChange={(e) => {
            setTitle(e.target.value);
            titleRef.current = e.target.value;
            autosave.schedule();
          }}
          onBlur={() => void autosave.flush()}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              editor?.commands.focus("start");
            }
          }}
          className="w-full bg-transparent text-2xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground/60"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {note.folderName && <>{note.folderName} · </>}
          {t("list.edited", { date: formatDate(new Date(note.updatedAt), lng, "medium") })}
        </p>
      </div>

      {editor && <EditorToolbar editor={editor} />}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
