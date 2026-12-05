"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { Loader2Icon, MessageSquarePlusIcon, MessagesSquareIcon, SendIcon, SparklesIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Markdown } from "@/components/shared/markdown";
import { today } from "@/lib/dates";
import { daysUntil } from "@/lib/data/todos-core";
import { guard, isNetworkError, NET_CODES } from "@/lib/net/guard";
import { cn } from "@/lib/utils";
import { loadChat, removeChat } from "./chat-actions";

export type ChatItem = { id: string; title: string; updatedAt: string };
type Msg = { id?: string; role: "user" | "assistant"; content: string };

const KNOWN_ERRORS = ["not_configured", "rate_limited", "not_enough_data", "refused", "overloaded", "busy", "timeout", "feature_disabled"];

/** Chats grouped like a chat app's sidebar: today, yesterday, the last week, older. Days are Dhaka days. */
function groupOf(iso: string): "today" | "yesterday" | "week" | "older" {
  const n = -daysUntil(today(new Date(iso)), today());
  return n <= 0 ? "today" : n === 1 ? "yesterday" : n <= 7 ? "week" : "older";
}

/**
 * The assistant chat: a list of saved chats (new chat, open, delete) beside the conversation. A bubble is only as wide as
 * its text. Messages are saved by the server after each answer; this component never sends history, only the chat id.
 */
export function ChatPanel({ initialChats }: { initialChats: ChatItem[] }) {
  const { t } = useT("ai");
  const { t: tc } = useT("common");
  const [chats, setChats] = useState(initialChats);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showList, setShowList] = useState(false);
  const [toDelete, setToDelete] = useState<ChatItem | null>(null);
  const [sending, startSend] = useTransition();
  const [opening, startOpen] = useTransition();
  const [deleting, startDelete] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending]);

  const fail = (code: string) => setError(NET_CODES.has(code) ? t(`common:errors.${code}`) : t(`errors.${KNOWN_ERRORS.includes(code) ? code : "generic"}`));

  const newChat = () => {
    setActiveId(null);
    setMessages([]);
    setError(null);
    setShowList(false);
  };

  const open = (id: string) => {
    if (id === activeId) return setShowList(false);
    setError(null);
    startOpen(async () => {
      const res = await guard(() => loadChat(id));
      if (!res.ok || !res.data) return void setError(t("chat.loadError"));
      setActiveId(id);
      setMessages(res.data.map((m) => ({ id: m.id, role: m.role, content: m.content })));
      setShowList(false);
    });
  };

  const send = (text: string) => {
    const q = text.trim();
    if (!q || sending) return;
    setError(null);
    setMessages((m) => [...m, { role: "user", content: q }]);
    setInput("");
    startSend(async () => {
      try {
        const res = await fetch("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatId: activeId ?? undefined, message: q }) });
        const data = await res.json();
        if (!res.ok) {
          // Nothing was saved, so the question goes back into the box to try again.
          setMessages((m) => m.slice(0, -1));
          setInput(q);
          return fail(data.error === "not_found" ? "generic" : data.error);
        }
        setMessages((m) => [...m, { role: "assistant", content: data.content }]);
        if (data.chatId) {
          setActiveId(data.chatId);
          setChats((c) => [{ id: data.chatId, title: data.title, updatedAt: data.updatedAt }, ...c.filter((x) => x.id !== data.chatId)]);
        } else if (data.saved === false) toast.warning(t("chat.notSaved"));
      } catch (e) {
        setMessages((m) => m.slice(0, -1));
        setInput(q);
        fail(isNetworkError(e) ? "offline" : "server");
      }
    });
  };

  const confirmDelete = () => {
    const chat = toDelete;
    if (!chat) return;
    startDelete(async () => {
      const res = await guard(() => removeChat(chat.id));
      if (!res.ok) return void toast.error(tc(res.error.replace(/^common:/, "")));
      setChats((c) => c.filter((x) => x.id !== chat.id));
      if (chat.id === activeId) newChat();
      setToDelete(null);
      toast.success(t("chat.delete.toast"));
    });
  };

  const groups = (["today", "yesterday", "week", "older"] as const).map((g) => ({ key: g, items: chats.filter((c) => groupOf(c.updatedAt) === g) })).filter((g) => g.items.length > 0);
  const suggestions = [t("chat.s1"), t("chat.s2"), t("chat.s3")];

  const list = (
    <nav aria-label={t("chat.history")} className="flex min-h-0 flex-col gap-3">
      <Button variant="outline" size="lg" onClick={newChat} className="w-full justify-start">
        <MessageSquarePlusIcon aria-hidden="true" />
        {t("chat.new")}
      </Button>
      {groups.length === 0 ? (
        <p className="px-1 text-sm text-muted-foreground">{t("chat.noChats")}</p>
      ) : (
        <div className="min-h-0 space-y-3 overflow-y-auto pe-1 @3xl/main:max-h-[26rem]">
          {groups.map((g) => (
            <section key={g.key}>
              <h3 className="mb-1 px-2 text-xs font-medium text-muted-foreground">{t(`chat.groups.${g.key}`)}</h3>
              <ul className="space-y-0.5">
                {g.items.map((c) => (
                  <li key={c.id} className={cn("group flex items-center gap-1 rounded-lg transition-colors", c.id === activeId ? "bg-primary/10" : "hover:bg-muted/60")}>
                    <button type="button" onClick={() => open(c.id)} aria-current={c.id === activeId ? "true" : undefined} className="min-w-0 flex-1 truncate rounded-lg px-2.5 py-2 text-start text-sm">
                      {c.title}
                    </button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`${t("chat.delete.label")}: ${c.title}`}
                      onClick={() => setToDelete(c)}
                      className="shrink-0 opacity-100 @3xl/main:opacity-0 @3xl/main:group-focus-within:opacity-100 @3xl/main:group-hover:opacity-100"
                    >
                      <Trash2Icon className="text-muted-foreground" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </nav>
  );

  return (
    <section className="rounded-2xl border bg-card p-4 sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold">{t("chat.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("chat.hint")}</p>
        </div>
        <Button variant="outline" size="sm" aria-expanded={showList} onClick={() => setShowList((v) => !v)} className="shrink-0 @3xl/main:hidden">
          <MessagesSquareIcon aria-hidden="true" />
          {t("chat.history")}
        </Button>
      </div>

      <div className="grid gap-4 @3xl/main:grid-cols-[15rem_minmax(0,1fr)]">
        <div className={cn("@3xl/main:block", showList ? "block" : "hidden")}>{list}</div>

        <div className="flex min-w-0 flex-col">
          {messages.length === 0 ? (
            <div className="mb-4 flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button key={s} type="button" onClick={() => send(s)} className="rounded-full border bg-background px-3 py-1.5 text-start text-xs hover:bg-muted">
                  {s}
                </button>
              ))}
            </div>
          ) : (
            <ul className="mb-4 max-h-[28rem] space-y-4 overflow-y-auto pe-1" aria-live="polite">
              {messages.map((m, i) => (
                <li key={m.id ?? i} className={cn("flex gap-2.5", m.role === "user" && "justify-end")}>
                  {m.role === "assistant" && (
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary/12 text-primary" aria-label={t("chat.assistant")}>
                      <SparklesIcon className="size-4" aria-hidden="true" />
                    </span>
                  )}
                  <div className={cn("w-fit max-w-[85%] rounded-2xl px-4 py-2.5 text-sm", m.role === "user" ? "rounded-ee-md bg-primary text-primary-foreground" : "rounded-es-md bg-muted")}>
                    {m.role === "user" ? <p className="whitespace-pre-wrap break-words">{m.content}</p> : <Markdown text={m.content} />}
                  </div>
                </li>
              ))}
              {sending && (
                <li className="flex items-center gap-2.5 text-xs text-muted-foreground">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
                    <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
                  </span>
                  {t("thinking")}
                </li>
              )}
              <div ref={endRef} />
            </ul>
          )}

          {opening && (
            <p role="status" className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
              {t("thinking")}
            </p>
          )}
          {error && (
            <p role="alert" className="mb-3 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </p>
          )}

          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <Input value={input} onChange={(e) => setInput(e.target.value)} maxLength={1500} placeholder={t("chat.placeholder")} aria-label={t("chat.placeholder")} className="h-10" />
            <Button type="submit" size="lg" disabled={sending || !input.trim()} aria-label={t("chat.send")}>
              <SendIcon aria-hidden="true" />
            </Button>
          </form>
        </div>
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && !deleting && setToDelete(null)}
        title={t("chat.delete.title")}
        description={t("chat.delete.description")}
        confirmLabel={t("chat.delete.confirm")}
        pending={deleting}
        onConfirm={confirmDelete}
      />
    </section>
  );
}
