"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { FolderPlusIcon, Loader2Icon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Field } from "@/components/shared/form";
import { guard } from "@/lib/net/guard";
import { deleteFolder, saveFolder } from "./actions";
import { notesHref } from "./href";
import { folderSchema, FOLDER_NAME_MAX } from "./schemas";

function FolderNameDialog({ open, onOpenChange, folder }: { open: boolean; onOpenChange: (o: boolean) => void; folder?: { id: string; name: string } }) {
  const { t } = useT("notes");
  const { t: tc } = useT("common");
  const [name, setName] = useState(folder?.name ?? "");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const submit = () => {
    const parsed = folderSchema.safeParse({ name });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "validation.nameRequired");
    setError(undefined);
    start(async () => {
      const res = await guard(() => saveFolder(folder?.id ?? null, { name }));
      if (res.ok) {
        toast.success(t("toast.folderSaved"));
        onOpenChange(false);
        return;
      }
      if (res.fieldErrors?.name) return setError(res.fieldErrors.name);
      toast.error(tc(res.error.replace(/^common:/, "")));
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{folder ? t("folderDialog.renameTitle") : t("folderDialog.newTitle")}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="space-y-4"
        >
          <Field id="folder-name" label={t("folderDialog.name")} error={error}>
            <Input id="folder-name" value={name} maxLength={FOLDER_NAME_MAX} autoFocus onChange={(e) => setName(e.target.value)} aria-invalid={!!error} aria-describedby={error ? "folder-name-error" : undefined} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" size="lg" disabled={pending} onClick={() => onOpenChange(false)}>
              {tc("actions.cancel")}
            </Button>
            <Button type="submit" size="lg" disabled={pending}>
              {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
              {folder ? t("folderDialog.save") : t("folderDialog.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function NewFolderButton() {
  const { t } = useT("notes");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)} className="shrink-0">
        <FolderPlusIcon aria-hidden="true" />
        {t("newFolder")}
      </Button>
      {open && <FolderNameDialog open={open} onOpenChange={setOpen} />}
    </>
  );
}

/** Rename and delete for the folder that is open. Deleting keeps its notes (they go to All notes). */
export function FolderMenu({ folder }: { folder: { id: string; name: string } }) {
  const { t } = useT("notes");
  const { t: tc } = useT("common");
  const router = useRouter();
  const [rename, setRename] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t("menu.open")} />}>
          <MoreHorizontalIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={() => setRename(true)}>
            <PencilIcon aria-hidden="true" />
            {t("folders.rename")}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setConfirm(true)}>
            <Trash2Icon aria-hidden="true" />
            {t("folders.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {rename && <FolderNameDialog open={rename} onOpenChange={setRename} folder={folder} />}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t("deleteFolder.title")}
        description={t("deleteFolder.description")}
        confirmLabel={t("deleteFolder.confirm")}
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const res = await guard(() => deleteFolder(folder.id));
            if (!res.ok) return void toast.error(tc(res.error.replace(/^common:/, "")));
            setConfirm(false);
            router.push(notesHref({}));
          })
        }
      />
    </>
  );
}
