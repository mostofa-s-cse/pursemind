"use client";

import { useT } from "next-i18next/client";
import { DownloadIcon, FileSpreadsheetIcon, FileTextIcon, SheetIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function ExportMenu({ from, to }: { from: string; to: string }) {
  const { t } = useT("reports");
  const href = (format: string) => `/api/export?format=${format}&from=${from}&to=${to}`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="lg" />}>
        <DownloadIcon aria-hidden="true" />
        {t("export.label")}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem render={<a href={href("csv")} download />}>
          <FileTextIcon aria-hidden="true" />
          {t("export.csv")}
        </DropdownMenuItem>
        <DropdownMenuItem render={<a href={href("xlsx")} download />}>
          <FileSpreadsheetIcon aria-hidden="true" />
          {t("export.xlsx")}
        </DropdownMenuItem>
        <DropdownMenuItem render={<a href={href("pdf")} download />}>
          <SheetIcon aria-hidden="true" />
          {t("export.pdf")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
