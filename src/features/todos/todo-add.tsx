"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/shared/date-picker";
import { guard } from "@/lib/net/guard";
import { saveTodo } from "./actions";
import { todoSchema, TODO_TITLE_MAX } from "./schemas";

/** Quick add: type, press Enter. `fixedDate` (calendar day panel) hides the date picker and uses that day. */
export function TodoAdd({
  fixedDate,
  placeholder,
}: {
  fixedDate?: string;
  placeholder?: string;
}) {
  const { t } = useT("todos");
  const { t: tc } = useT("common");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [pending, start] = useTransition();

  const submit = () => {
    const input = { title, dueDate: fixedDate ?? dueDate };
    if (!todoSchema.safeParse(input).success) return;
    start(async () => {
      const res = await guard(() => saveTodo(null, input));
      if (!res.ok)
        return void toast.error(tc(res.error.replace(/^common:/, "")));
      setTitle("");
      setDueDate("");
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
      <Input
        value={title}
        maxLength={TODO_TITLE_MAX}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={placeholder ?? t("add.placeholder")}
        aria-label={placeholder ?? t("add.placeholder")}
        className="h-10 min-w-48 flex-1"
      />
      {!fixedDate && (
        <DatePicker
          value={dueDate}
          onChange={setDueDate}
          clearable
          placeholder={t("add.noDate")}
          aria-label={t("add.dueDate")}
          className="w-44"
        />
      )}
      <Button
        type="submit"
        size="lg"
        className="h-10"
        disabled={pending || !title.trim()}
      >
        {pending ? (
          <Loader2Icon className="animate-spin" aria-hidden="true" />
        ) : (
          <PlusIcon aria-hidden="true" />
        )}
        {t("add.button")}
      </Button>
    </form>
  );
}
