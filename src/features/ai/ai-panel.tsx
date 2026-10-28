"use client";

import { useRef, useState, useTransition } from "react";
import { useT } from "next-i18next/client";
import { BrainCircuitIcon, Loader2Icon, SendIcon, SparklesIcon, TrendingUpIcon, PiggyBankIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Markdown } from "@/components/shared/markdown";
import { cn } from "@/lib/utils";

type Kind = "monthly_analysis" | "savings_tips" | "forecast";
export type SavedInsight = { id: string; kind: Kind; content: string; createdAt: string };
type Msg = { role: "user" | "assistant"; content: string };

const KINDS: { kind: Kind; icon: typeof BrainCircuitIcon }[] = [
  { kind: "monthly_analysis", icon: BrainCircuitIcon },
  { kind: "savings_tips", icon: PiggyBankIcon },
  { kind: "forecast", icon: TrendingUpIcon },
];

type PollOutcome = { ok: true; result: unknown } | { ok: false; code: string };

/** Polls a background job: 1 s first, easing to 3 s, giving up after 3 minutes. */
async function pollJob(jobId: string): Promise<PollOutcome> {
  const deadline = Date.now() + 180_000;
  let delay = 1000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, delay));
    delay = Math.min(delay * 1.3, 3000);
    const res = await fetch(`/api/jobs/${jobId}`, { cache: "no-store" });
    if (!res.ok) return { ok: false, code: "generic" };
    const job = (await res.json()) as { status: string; result?: unknown; errorCode?: string };
    if (job.status === "succeeded") return { ok: true, result: job.result };
    if (job.status === "failed") return { ok: false, code: job.errorCode ?? "generic" };
  }
  return { ok: false, code: "timeout" };
}

export function AiPanel({ configured, initial, locale }: { configured: boolean; initial: SavedInsight[]; locale: string }) {
  const { t } = useT("ai");
  const [insights, setInsights] = useState(initial);
  const [active, setActive] = useState<Kind>(initial[0]?.kind ?? "monthly_analysis");
  const [loading, setLoading] = useState<Kind | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [chat, setChat] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, startSend] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  const fail = (code: string) =>
    setError(t(`errors.${["not_configured", "rate_limited", "not_enough_data", "refused", "overloaded", "busy", "timeout"].includes(code) ? code : "generic"}`));

  const generate = async (kind: Kind) => {
    setError(null);
    setLoading(kind);
    setActive(kind);
    try {
      // The model call runs in the background worker: start the job, then poll until it finishes.
      const res = await fetch("/api/ai/insights", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) });
      const started = await res.json();
      if (res.status !== 202) return fail(res.status === 429 && !started.error ? "rate_limited" : started.error);

      const outcome = await pollJob(started.jobId);
      if (!outcome.ok) return fail(outcome.code);
      const r = outcome.result as { id: string; content: string; createdAt: string };
      setInsights((prev) => [{ id: r.id, kind, content: r.content, createdAt: r.createdAt }, ...prev]);
    } catch {
      fail("generic");
    } finally {
      setLoading(null);
    }
  };

  const send = (text: string) => {
    const q = text.trim();
    if (!q || sending) return;
    setError(null);
    const next: Msg[] = [...chat, { role: "user", content: q }];
    setChat(next);
    setInput("");
    startSend(async () => {
      try {
        const res = await fetch("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next.slice(-10) }) });
        const data = await res.json();
        if (!res.ok) return fail(data.error);
        setChat((c) => [...c, { role: "assistant", content: data.content }]);
        setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
      } catch {
        fail("generic");
      }
    });
  };

  const current = insights.find((i) => i.kind === active);
  const fmt = (iso: string) => new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  const suggestions = [t("chat.s1"), t("chat.s2"), t("chat.s3")];

  if (!configured) {
    return (
      <div role="status" className="rounded-2xl border border-dashed bg-card p-6 text-sm">
        <p className="font-medium">{t("setup.title")}</p>
        <p className="mt-1 text-muted-foreground">{t("setup.body")}</p>
        <code className="mt-3 block rounded-lg bg-muted px-3 py-2 text-xs">ANTHROPIC_API_KEY=sk-ant-…</code>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        {KINDS.map(({ kind, icon: Icon }) => (
          <button
            key={kind}
            type="button"
            onClick={() => (insights.some((i) => i.kind === kind) ? setActive(kind) : generate(kind))}
            aria-pressed={active === kind}
            className={cn("flex items-start gap-3 rounded-2xl border bg-card p-4 text-start transition-colors hover:bg-muted/50", active === kind && "border-primary bg-primary/5")}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
              {loading === kind ? <Loader2Icon className="size-5 animate-spin" aria-hidden="true" /> : <Icon className="size-5" aria-hidden="true" />}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium">{t(`kinds.${kind}.title`)}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{t(`kinds.${kind}.desc`)}</span>
            </span>
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <section className="rounded-2xl border bg-card p-4 sm:p-6" aria-live="polite" aria-busy={loading !== null}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold">
            <SparklesIcon className="size-4 text-gold" aria-hidden="true" />
            {t(`kinds.${active}.title`)}
          </h2>
          <Button variant="outline" size="lg" disabled={loading !== null} onClick={() => generate(active)}>
            {loading === active && <Loader2Icon className="animate-spin" aria-hidden="true" />}
            {current ? t("regenerate") : t("generate")}
          </Button>
        </div>
        {loading === active ? (
          <div className="space-y-3" role="status" aria-label={t("thinking")}>
            {[90, 70, 80, 55].map((w) => (
              <div key={w} className="h-4 animate-pulse rounded bg-muted" style={{ width: `${w}%` }} />
            ))}
          </div>
        ) : current ? (
          <>
            <Markdown text={current.content} />
            <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">{t("generatedAt", { when: fmt(current.createdAt) })} · {t("disclaimer")}</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t("emptyInsight")}</p>
        )}
      </section>

      <section className="rounded-2xl border bg-card p-4 sm:p-6">
        <h2 className="mb-1 font-semibold">{t("chat.title")}</h2>
        <p className="mb-4 text-sm text-muted-foreground">{t("chat.hint")}</p>

        {chat.length === 0 ? (
          <div className="mb-4 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button key={s} type="button" onClick={() => send(s)} className="rounded-full border bg-background px-3 py-1.5 text-start text-xs hover:bg-muted">
                {s}
              </button>
            ))}
          </div>
        ) : (
          <ul className="mb-4 max-h-[28rem] space-y-3 overflow-y-auto" aria-live="polite">
            {chat.map((m, i) => (
              <li key={i} className={cn("max-w-[92%] rounded-2xl px-4 py-2.5 text-sm", m.role === "user" ? "ms-auto bg-primary text-primary-foreground" : "bg-muted")}>
                {m.role === "user" ? m.content : <Markdown text={m.content} />}
              </li>
            ))}
            {sending && (
              <li className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
                {t("thinking")}
              </li>
            )}
            <div ref={endRef} />
          </ul>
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
      </section>
    </div>
  );
}
