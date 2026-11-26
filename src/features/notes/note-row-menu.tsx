"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { FolderIcon, MoreHorizontalIcon, PinIcon, PinOffIcon, RotateCcwIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { guard } from "@/lib/net/guard";
import { deleteNoteForever, moveNote, restoreNote, setNotePinned, trashNote } from "./actions";
import { notesHref, type NotesParams } from "./href";

type Folder = { id: string; name: string };

/** Per-note actions: pin, move, trash; in the trash view, restore and delete forever (behind a confirm). */
export function NoteRowMenu({ note, folders, params, open }: { note: { id: string; pinned: boolean; folderId: string | null; deleted: boolean }; folders: Folder[]; params: NotesParams; open: boolean }) {
  const { t } = useT("notes");
  const { t: tc } = useT("common");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);

  const run = (call: () => Promise<{ ok: boolean; error?: string }>, done?: string, leaveNote = false) =>
    start(async () => {
      const res = await call();
      if (!res.ok) return void toast.error(tc((res.error ?? "errors.generic").replace(/^common:/, "")));
      if (done) toast.success(done);
      if (leaveNote && open) router.replace(notesHref({ ...params, note: undefined }));
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t("menu.open")} disabled={pending} />}>
          <MoreHorizontalIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {note.deleted ? (
            <>
              <DropdownMenuItem onClick={() => run(() => guard(() => restoreNote(note.id)), t("toast.restored"), true)}>
                <RotateCcwIcon aria-hidden="true" />
                {t("menu.restore")}
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onClick={() => setConfirm(true)}>
                <Trash2Icon aria-hidden="true" />
                {t("menu.deleteForever")}
              </DropdownMenuItem>
            </>
          ) : (
            <>
              <DropdownMenuItem onClick={() => run(() => guard(() => setNotePinned(note.id, !note.pinned)))}>
                {note.pinned ? <PinOffIcon aria-hidden="true" /> : <PinIcon aria-hidden="true" />}
                {note.pinned ? t("menu.unpin") : t("menu.pin")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
              <DropdownMenuLabel>{t("menu.move")}</DropdownMenuLabel>
              {note.folderId && (
                <DropdownMenuItem onClick={() => run(() => guard(() => moveNote(note.id, null)))}>
                  <FolderIcon aria-hidden="true" />
                  {t("folders.noFolder")}
                </DropdownMenuItem>
              )}
              {folders
                .filter((f) => f.id !== note.folderId)
                .map((f) => (
                  <DropdownMenuItem key={f.id} onClick={() => run(() => guard(() => moveNote(note.id, f.id)))}>
                    <FolderIcon aria-hidden="true" />
                    <span className="truncate">{f.name}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => run(() => guard(() => trashNote(note.id)), t("toast.trashed"), true)}>
                <Trash2Icon aria-hidden="true" />
                {t("menu.moveToTrash")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t("deleteForever.title")}
        description={t("deleteForever.description")}
        confirmLabel={t("deleteForever.confirm")}
        pending={pending}
        onConfirm={() => {
          run(() => guard(() => deleteNoteForever(note.id)), t("toast.deleted"), true);
          setConfirm(false);
        }}
      />
    </>
  );
}
