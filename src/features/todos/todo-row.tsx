"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { Loader2Icon, PencilIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DatePicker } from "@/components/shared/date-picker";
import { Field } from "@/components/shared/form";
import { formatDate, today } from "@/lib/dates";
import type { Todo } from "@/lib/data/todos-core";
import { guard } from "@/lib/net/guard";
import { cn } from "@/lib/utils";
import { deleteTodo, saveTodo, setTodoDone } from "./actions";
import { todoSchema, TODO_TITLE_MAX } from "./schemas";

const failure = (tc: (k: string) => string, error: string) =>
  tc(error.replace(/^common:/, ""));

function EditDialog({
  todo,
  open,
  onOpenChange,
}: {
  todo: Todo;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { t } = useT("todos");
  const { t: tc } = useT("common");
  const [title, setTitle] = useState(todo.title);
  const [dueDate, setDueDate] = useState(todo.dueDate ?? "");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const submit = () => {
    const parsed = todoSchema.safeParse({ title, dueDate });
    if (!parsed.success)
      return setError(
        parsed.error.issues[0]?.message ?? "validation.nameRequired",
      );
    setError(undefined);
    start(async () => {
      const res = await guard(() => saveTodo(todo.id, { title, dueDate }));
      if (res.ok) return onOpenChange(false);
      if (res.fieldErrors?.title) return setError(res.fieldErrors.title);
      toast.error(failure(tc, res.error));
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("edit.title")}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="space-y-4"
        >
          <Field id="todo-title" label={t("edit.name")} error={error}>
            <Input
              id="todo-title"
              value={title}
              maxLength={TODO_TITLE_MAX}
              autoFocus
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={!!error}
            />
          </Field>
          <Field id="todo-due" label={t("add.dueDate")} optional>
            <DatePicker
              id="todo-due"
              value={dueDate}
              onChange={setDueDate}
              clearable
              placeholder={t("add.noDate")}
            />
          </Field>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              {tc("actions.cancel")}
            </Button>
            <Button type="submit" size="lg" disabled={pending}>
              {pending && (
                <Loader2Icon className="animate-spin" aria-hidden="true" />
              )}
              {t("edit.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** One todo: tick (optimistic, rolled back on failure), edit and delete. Shared by /todos and the calendar day panel. */
export function TodoRow({
  todo,
  lng,
  showDate = true,
}: {
  todo: Todo;
  lng: string;
  showDate?: boolean;
}) {
  const { t } = useT("todos");
  const { t: tc } = useT("common");
  const [done, setDone] = useState(todo.done);
  const [edit, setEdit] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const overdue = !done && !!todo.dueDate && todo.dueDate < today();

  // A refreshed server value wins once the row is re-rendered with a different `done`.
  const [seen, setSeen] = useState(todo.done);
  if (seen !== todo.done) {
    setSeen(todo.done);
    setDone(todo.done);
  }

  const toggle = (next: boolean) => {
    setDone(next);
    start(async () => {
      const res = await guard(() => setTodoDone(todo.id, next));
      if (!res.ok) {
        setDone(!next);
        toast.error(failure(tc, res.error));
      }
    });
  };

  return (
    <li className="group flex min-h-10 items-center gap-3 rounded-xl px-3 py-1 transition-colors hover:bg-muted/60">
      <Checkbox
        checked={done}
        onCheckedChange={(v) => toggle(v === true)}
        aria-label={done ? t("untick") : t("tick")}
        className="size-5 rounded-md"
      />
      <p
        className={cn(
          "min-w-0 flex-1 truncate",
          done && "text-muted-foreground line-through",
        )}
      >
        {todo.title}
      </p>
      {showDate && todo.dueDate && (
        <p
          className={cn(
            "w-32 shrink-0 text-end font-mono text-xs tabular-nums",
            overdue ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {t("due", { date: formatDate(todo.dueDate, lng) })}
        </p>
      )}
      <div className="flex shrink-0 gap-0.5 opacity-100 transition-opacity @4xl/main:opacity-0 @4xl/main:group-focus-within:opacity-100 @4xl/main:group-hover:opacity-100">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("edit.label")}
          onClick={() => setEdit(true)}
        >
          <PencilIcon aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("delete.label")}
          onClick={() => setConfirm(true)}
        >
          <Trash2Icon aria-hidden="true" />
        </Button>
      </div>
      {edit && <EditDialog todo={todo} open={edit} onOpenChange={setEdit} />}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t("delete.title")}
        description={t("delete.description")}
        confirmLabel={t("delete.confirm")}
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const res = await guard(() => deleteTodo(todo.id));
            if (!res.ok) return void toast.error(failure(tc, res.error));
            setConfirm(false);
            toast.success(t("toast.deleted"));
          })
        }
      />
    </li>
  );
}
