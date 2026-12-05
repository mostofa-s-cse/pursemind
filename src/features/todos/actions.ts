"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import { booleanSchema, idSchema, nullableIdSchema } from "@/lib/schemas/common";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";
import { todoSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function saveTodo(rawId: unknown, input: unknown): Promise<ActionResult> {
  const idResult = nullableIdSchema.safeParse(rawId);
  if (!idResult.success) return { ok: false, error: "errors.notFound" };
  const parsed = todoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const { supabase, user } = await requireUser();
  const row = { title: parsed.data.title, due_date: parsed.data.dueDate };
  const id = idResult.data;
  const res = id ? await supabase.from("todos").update(row).eq("id", id) : await supabase.from("todos").insert({ ...row, user_id: user.id });
  if (res.error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function setTodoDone(rawId: unknown, rawDone: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(rawId);
  const done = booleanSchema.safeParse(rawDone);
  if (!id.success || !done.success) return { ok: false, error: "errors.notFound" };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("todos").update({ done: done.data, done_at: done.data ? new Date().toISOString() : null }).eq("id", id.data);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function deleteTodo(rawId: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(rawId);
  if (!id.success) return { ok: false, error: "errors.notFound" };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("todos").delete().eq("id", id.data);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

/** Removes every todo that is ticked. Open ones are never touched. */
export async function clearDoneTodos(): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("todos").delete().eq("done", true);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}
