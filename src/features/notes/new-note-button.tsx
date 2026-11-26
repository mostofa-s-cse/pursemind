"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { Loader2Icon, SquarePenIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { guard } from "@/lib/net/guard";
import { createNote } from "./actions";
import { notesHref } from "./href";

export function NewNoteButton({ folderId }: { folderId?: string }) {
  const { t } = useT("notes");
  const { t: tc } = useT("common");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      size="lg"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await guard(() => createNote({ folderId: folderId ?? null }));
          if (!res.ok || !res.data) return void toast.error(tc(res.ok ? "errors.generic" : res.error.replace(/^common:/, "")));
          router.push(notesHref({ folder: folderId, note: res.data.id }));
        })
      }
    >
      {pending ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <SquarePenIcon aria-hidden="true" />}
      {t("new")}
    </Button>
  );
}
