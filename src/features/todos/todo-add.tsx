"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/shared/date-picker";
import { guard } from "@/lib/net/guard";
import { cn } from "@/lib/utils";
import { shiftDay, today } from "@/lib/dates";
import { saveTodo } from "./actions";
import { todoSchema, TODO_TITLE_MAX } from "./schemas";

/** Quick add: type, press Enter. `fixedDate` (calendar day panel) hides the date picker and uses that day. */
export function TodoAdd({ fixedDate, placeholder }: { fixedDate?: string; placeholder?: string }) {
  const { t } = useT("todos");
  const { t: tc } = useT("common");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [custom, setCustom] = useState(false);
  const [pending, start] = useTransition();
  const day = (n: number) => shiftDay(today(), n);
  const presets = [
    { key: "none", label: t("add.noDate"), value: "" },
    { key: "today", label: t("add.today"), value: day(0) },
    { key: "tomorrow", label: t("add.tomorrow"), value: day(1) },
  ];

  const submit = () => {
    const input = { title, dueDate: fixedDate ?? dueDate };
    if (!todoSchema.safeParse(input).success) return;
    start(async () => {
      const res = await guard(() => saveTodo(null, input));
      if (!res.ok) return void toast.error(tc(res.error.replace(/^common:/, "")));
      setTitle("");
      setDueDate("");
      setCustom(false);
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <Input value={title} maxLength={TODO_TITLE_MAX} onChange={(e) => setTitle(e.target.value)} placeholder={placeholder ?? t("add.placeholder")} aria-label={placeholder ?? t("add.placeholder")} className="min-w-48 flex-1" />
      <Button type="submit" size="lg" disabled={pending || !title.trim()}>
        {pending ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <PlusIcon aria-hidden="true" />}
        {t("add.button")}
      </Button>
      {!fixedDate && (
        <div role="group" aria-label={t("add.dueDate")} className="flex basis-full flex-wrap items-center gap-1.5">
          {presets.map((p) => {
            const on = !custom && dueDate === p.value;
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setCustom(false);
                  setDueDate(p.value);
                }}
                className={cn("rounded-full border px-3 py-1 text-xs transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted/60")}
              >
                {p.label}
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={custom}
            onClick={() => setCustom(true)}
            className={cn("rounded-full border px-3 py-1 text-xs transition-colors", custom ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted/60")}
          >
            {t("add.pick")}
          </button>
          {custom && <DatePicker value={dueDate} onChange={setDueDate} clearable placeholder={t("add.pick")} aria-label={t("add.dueDate")} className="w-44" />}
        </div>
      )}
    </form>
  );
}
