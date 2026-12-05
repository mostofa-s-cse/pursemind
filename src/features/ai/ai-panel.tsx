"use client";

import { isNetworkError, NET_CODES } from "@/lib/net/guard";
import { useState } from "react";
import { useT } from "next-i18next/client";
import { BrainCircuitIcon, Loader2Icon, SparklesIcon, TrendingUpIcon, PiggyBankIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/shared/markdown";
import { cn } from "@/lib/utils";
import { enqueueFailureCode, pollJob } from "@/lib/jobs/client";
import { ChatPanel, type ChatItem } from "./chat-panel";

type Kind = "monthly_analysis" | "savings_tips" | "forecast";
export type SavedInsight = { id: string; kind: Kind; content: string; createdAt: string };

const KINDS: { kind: Kind; icon: typeof BrainCircuitIcon }[] = [
  { kind: "monthly_analysis", icon: BrainCircuitIcon },
  { kind: "savings_tips", icon: PiggyBankIcon },
  { kind: "forecast", icon: TrendingUpIcon },
];

export function AiPanel({ configured, initial, chats, locale }: { configured: boolean; initial: SavedInsight[]; chats: ChatItem[]; locale: string }) {
  const { t } = useT("ai");
  const [insights, setInsights] = useState(initial);
  const [active, setActive] = useState<Kind>(initial[0]?.kind ?? "monthly_analysis");
  const [loading, setLoading] = useState<Kind | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fail = (code: string) =>
    setError(NET_CODES.has(code) ? t(`common:errors.${code}`) : t(`errors.${["not_configured", "rate_limited", "not_enough_data", "refused", "overloaded", "busy", "timeout", "feature_disabled"].includes(code) ? code : "generic"}`));

  const generate = async (kind: Kind) => {
    setError(null);
    setLoading(kind);
    setActive(kind);
    try {
      // The model call runs in the background worker: start the job, then poll until it finishes.
      const res = await fetch("/api/ai/insights", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) });
      const started = await res.json();
      if (res.status !== 202) return fail(res.status === 429 && started.error === "rate_limited" ? "rate_limited" : enqueueFailureCode(res.status, started.error));

      const outcome = await pollJob(started.jobId);
      if (!outcome.ok) return fail(outcome.code);
      const r = outcome.result as { id: string; content: string; createdAt: string };
      setInsights((prev) => [{ id: r.id, kind, content: r.content, createdAt: r.createdAt }, ...prev]);
    } catch (error) {
      fail(isNetworkError(error) ? "offline" : "server");
    } finally {
      setLoading(null);
    }
  };

  const current = insights.find((i) => i.kind === active);
  const fmt = (iso: string) => new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

  if (!configured) {
    return (
      <div role="status" className="rounded-2xl border border-dashed bg-card p-6 text-sm">
        <p className="font-medium">{t("setup.title")}</p>
        <p className="mt-1 text-muted-foreground">{t("setup.body")}</p>
        <code className="mt-3 block rounded-lg bg-muted px-3 py-2 text-xs">GEMINI_API_KEY=AQ.…</code>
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

      <ChatPanel initialChats={chats} />
    </div>
  );
}
