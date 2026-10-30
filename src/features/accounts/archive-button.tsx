"use client";

import { guard } from "@/lib/net/guard";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { ArchiveIcon, ArchiveRestoreIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setAccountActive } from "./actions";

export function ArchiveButton({ id, active }: { id: string; active: boolean }) {
  const { t } = useT("common");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="outline"
      size="lg"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await guard(() => setAccountActive(id, !active));
          if (res.ok) {
            toast.success(t("state.saved"));
            router.refresh();
          } else toast.error(t(res.error));
        })
      }
    >
      {active ? <ArchiveIcon aria-hidden="true" /> : <ArchiveRestoreIcon aria-hidden="true" />}
      {active ? t("actions.archive") : t("actions.restore")}
    </Button>
  );
}
