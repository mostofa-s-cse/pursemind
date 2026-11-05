"use client";

import { isNetworkError, NET_CODES } from "@/lib/net/guard";
import { useState } from "react";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { DownloadIcon, FileSpreadsheetIcon, FileTextIcon, Loader2Icon, SheetIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { enqueueFailureCode, pollJob } from "@/lib/jobs/client";

type Format = "csv" | "xlsx" | "pdf";

/** The file is built by the background worker: start the job, wait for it, then download from a short-lived signed URL. */
export function ExportMenu({ from, to }: { from: string; to: string }) {
  const { t } = useT("reports");
  const [busy, setBusy] = useState<Format | null>(null);

  const run = async (format: Format) => {
    if (busy) return;
    setBusy(format);
    const toastId = toast.loading(t("export.preparing"));
    const fail = (code: string) => toast.error(NET_CODES.has(code) ? t(`common:errors.${code}`) : t(["busy", "overloaded", "rate_limited", "timeout", "feature_disabled"].includes(code) ? `export.${code}` : "export.failed"), { id: toastId });
    try {
      const res = await fetch("/api/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ format, from, to }) });
      const started = await res.json().catch(() => ({}));
      if (res.status !== 202) return fail(res.status === 429 && started.error === "rate_limited" ? "rate_limited" : enqueueFailureCode(res.status, started.error));
      const outcome = await pollJob(started.jobId, 240_000);
      if (!outcome.ok) return fail(outcome.code);
      // A file with only the header row looks like a broken export: say why there is nothing instead.
      const rows = (outcome.result as { rows?: number } | null)?.rows;
      if (rows === 0) return void toast.info(t("export.empty"), { id: toastId, duration: 8000 });
      // Mobile browsers often block a download started after a long wait (no tap behind it), so also offer a tap.
      const url = `/api/jobs/${started.jobId}/download`;
      toast.success(t("export.ready"), { id: toastId, duration: 30_000, action: { label: t("export.download"), onClick: () => window.location.assign(url) } });
      window.location.assign(url);
    } catch (error) {
      fail(isNetworkError(error) ? "offline" : "server");
    } finally {
      setBusy(null);
    }
  };

  const items: { format: Format; icon: typeof FileTextIcon }[] = [
    { format: "csv", icon: FileTextIcon },
    { format: "xlsx", icon: FileSpreadsheetIcon },
    { format: "pdf", icon: SheetIcon },
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="lg" disabled={busy !== null} />}>
        {busy ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <DownloadIcon aria-hidden="true" />}
        {t("export.label")}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {items.map(({ format, icon: Icon }) => (
          <DropdownMenuItem key={format} onClick={() => run(format)}>
            <Icon aria-hidden="true" />
            {t(`export.${format}`)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
