import { PrivateAmount } from "@/components/shared/private-amount";
import { cn } from "@/lib/utils";
import { formatMoney, type Money } from "@/lib/money";

type Tone = "income" | "expense" | "neutral" | "auto";

/** Money with tabular figures, masked until tapped (see PrivateAmount); color is paired with a +/- sign so it never relies on color alone. */
export function Amount({
  value,
  locale,
  tone = "neutral",
  signed = false,
  compact = false,
  currency,
  className,
  hideIcon,
}: {
  value: Money;
  locale: string;
  tone?: Tone;
  signed?: boolean;
  compact?: boolean;
  currency?: string;
  className?: string;
  hideIcon?: boolean;
}) {
  const n = Number(value ?? 0);
  const resolved: Exclude<Tone, "auto"> = tone === "auto" ? (n < 0 ? "expense" : n > 0 ? "income" : "neutral") : tone;
  const text = formatMoney(Math.abs(n) === 0 ? 0 : n, locale, { compact, currency });
  const prefix = signed ? (resolved === "income" ? "+" : resolved === "expense" && n >= 0 ? "−" : "") : "";

  return (
    <span
      className={cn(
        "num whitespace-nowrap font-medium",
        resolved === "income" && "text-income",
        resolved === "expense" && "text-expense",
        className,
      )}
    >
      <PrivateAmount hideIcon={hideIcon}>
        {prefix}
        {text}
      </PrivateAmount>
    </span>
  );
}
