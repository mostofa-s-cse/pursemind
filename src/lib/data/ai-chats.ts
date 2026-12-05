import "server-only";
import { chatAad, decryptChatText, encryptChatText } from "@/lib/chat-crypto";
import { titleFrom } from "@/features/ai/chat-title";
import { requireUser } from "./session";

export type ChatSummary = { id: string; title: string; updatedAt: string };
export type ChatMessage = { id: string; role: "user" | "assistant"; content: string; createdAt: string };

/** The user's chats, newest activity first. Titles are decrypted here; one that cannot be read throws rather than showing blank. */
export async function listChats(limit = 50): Promise<ChatSummary[]> {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from("ai_chats").select("id, title_enc, updated_at").order("updated_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []).map((c) => ({ id: c.id, title: decryptChatText(c.title_enc, chatAad("title_enc", c.id, user.id)), updatedAt: c.updated_at }));
}

/** Oldest first. Null when the chat does not exist (or is not the user's). */
export async function getChatMessages(chatId: string, limit = 200): Promise<ChatMessage[] | null> {
  const { supabase, user } = await requireUser();
  const { data: chat } = await supabase.from("ai_chats").select("id").eq("id", chatId).maybeSingle();
  if (!chat) return null;
  const { data, error } = await supabase.from("ai_chat_messages").select("id, role, content_enc, created_at").eq("chat_id", chatId).order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? [])
    .reverse()
    .map((m) => ({ id: m.id, role: m.role as ChatMessage["role"], content: decryptChatText(m.content_enc, chatAad("content_enc", m.id, user.id)), createdAt: m.created_at }));
}

/**
 * Saves a question and its answer together, in a new chat when `chatId` is not given. Nothing is written when the model
 * failed, so a failed question never leaves half a conversation behind. Returns null when `chatId` is not the user's.
 */
export async function saveExchange(input: { chatId?: string; question: string; answer: string }): Promise<{ chatId: string; title: string; updatedAt: string } | null> {
  const { supabase, user } = await requireUser();
  const now = Date.now();
  let chatId = input.chatId;
  let title: string;
  if (chatId) {
    const { data: chat } = await supabase.from("ai_chats").select("id, title_enc").eq("id", chatId).maybeSingle();
    if (!chat) return null;
    title = decryptChatText(chat.title_enc, chatAad("title_enc", chat.id, user.id));
  } else {
    chatId = crypto.randomUUID();
    title = titleFrom(input.question);
    const { error } = await supabase.from("ai_chats").insert({ id: chatId, user_id: user.id, title_enc: encryptChatText(title, chatAad("title_enc", chatId, user.id)) });
    if (error) throw error;
  }
  const row = (role: "user" | "assistant", text: string, at: number) => {
    const id = crypto.randomUUID();
    return { id, chat_id: chatId as string, user_id: user.id, role, content_enc: encryptChatText(text, chatAad("content_enc", id, user.id)), created_at: new Date(at).toISOString() };
  };
  const { error } = await supabase.from("ai_chat_messages").insert([row("user", input.question, now), row("assistant", input.answer, now + 1)]);
  if (error) throw error;
  // Moves the chat to the top of the list.
  const { data: touched } = await supabase.from("ai_chats").update({ title_enc: encryptChatText(title, chatAad("title_enc", chatId, user.id)) }).eq("id", chatId).select("updated_at").single();
  return { chatId, title, updatedAt: touched?.updated_at ?? new Date(now).toISOString() };
}

export async function deleteChat(chatId: string): Promise<boolean> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("ai_chats").delete().eq("id", chatId).select("id");
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}
