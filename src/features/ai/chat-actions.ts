"use server";

import { z } from "zod";
import { requireUser } from "@/lib/data/session";
import { deleteChat, getChatMessages, type ChatMessage } from "@/lib/data/ai-chats";
import type { ActionResult } from "@/types/domain";

const idSchema = z.uuid();

/** The messages of one saved chat, for the chat list. */
export async function loadChat(rawId: unknown): Promise<ActionResult<ChatMessage[]>> {
  const id = idSchema.safeParse(rawId);
  if (!id.success) return { ok: false, error: "errors.notFound" };
  await requireUser();
  try {
    const messages = await getChatMessages(id.data);
    return messages ? { ok: true, data: messages } : { ok: false, error: "errors.notFound" };
  } catch (error) {
    console.error("[ai-chat] could not read a chat", error instanceof Error ? error.name : error);
    return { ok: false, error: "errors.generic" };
  }
}

export async function removeChat(rawId: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(rawId);
  if (!id.success) return { ok: false, error: "errors.notFound" };
  await requireUser();
  try {
    return (await deleteChat(id.data)) ? { ok: true } : { ok: false, error: "errors.notFound" };
  } catch {
    return { ok: false, error: "errors.generic" };
  }
}
