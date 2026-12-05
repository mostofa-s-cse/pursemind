"use client";

import { useState } from "react";
import { useT } from "next-i18next/client";
import { Loader2Icon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/shared/markdown";
import { isNetworkError, NET_CODES } from "@/lib/net/guard";
import { enqueueFailureCode, pollJob } from "@/lib/jobs/client";

type Advice = { content: string; createdAt: string };
const KNOWN = ["not_configured", "rate_limited", "not_enough_data", "refused", "overloaded", "busy", "timeout", "feature_disabled"];

/** The assistant's advice on the summary above. It is written in the background after each period; this also lets the user ask for it now. */
export function SummaryAdvice({ kind, initial, canAsk, locale }: { kind: "weekly_summary" | "monthly_summary"; initial: Advice | null; canAsk: boolean; locale: string }) {
  const { t } = useT("ai");
  const [advice, setAdvice] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fail = (code: string) => setError(NET_CODES.has(code) ? t(`common:errors.${code}`) : t(`errors.${KNOWN.includes(code) ? code : "generic"}`));

  const ask = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/ai/insights", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) });
      const started = await res.json();
      if (res.status !== 202) return fail(res.status === 429 && started.error === "rate_limited" ? "rate_limited" : enqueueFailureCode(res.status, started.error));
      const outcome = await pollJob(started.jobId);
      if (!outcome.ok) return fail(outcome.code);
      const r = outcome.result as { content: string; createdAt: string };
      setAdvice({ content: r.content, createdAt: r.createdAt });
    } catch (e) {
      fail(isNetworkError(e) ? "offline" : "server");
    } finally {
      setLoading(false);
    }
  };

  if (!advice && !canAsk) return null;
  const when = advice ? new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", { dateStyle: "medium" }).format(new Date(advice.createdAt)) : "";

  return (
    <div className="rounded-xl border border-primary/20 bg-card p-4" aria-live="polite" aria-busy={loading}>
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
        <SparklesIcon className="size-4 text-gold" aria-hidden="true" />
        {t("summary.aiTitle")}
        {advice && <span className="ms-auto text-xs font-normal text-muted-foreground">{when}</span>}
      </h3>
      {advice ? (
        <Markdown text={advice.content} />
      ) : (
        <Button variant="outline" size="lg" disabled={loading} onClick={ask}>
          {loading ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <SparklesIcon aria-hidden="true" />}
          {t("summary.askAi")}
        </Button>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
