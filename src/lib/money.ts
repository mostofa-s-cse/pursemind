// Money is stored as numeric(18,2). In TypeScript we do arithmetic on integer
// paisa so sums never pick up floating-point drift.

export type Money = number | string | null | undefined;

export const toPaisa = (value: Money): number => Math.round(Number(value ?? 0) * 100);
export const fromPaisa = (paisa: number): number => paisa / 100;

export const sumMoney = (values: Money[]): number =>
  fromPaisa(values.reduce<number>((acc, v) => acc + toPaisa(v), 0));

export const subMoney = (a: Money, b: Money): number => fromPaisa(toPaisa(a) - toPaisa(b));

/** Percentage of `part` in `whole`, 0 when whole is 0. */
export const percentOf = (part: Money, whole: Money): number => {
  const w = toPaisa(whole);
  return w === 0 ? 0 : (toPaisa(part) / w) * 100;
};

const INTL_LOCALE = { en: "en-BD", bn: "bn-BD" } as const;
export type AppLocale = keyof typeof INTL_LOCALE;

export const intlLocale = (locale: string): string => INTL_LOCALE[locale as AppLocale] ?? "en-BD";

/** Bangla short form with full words (১.১ হাজার, ২ লাখ, ১.৫ কোটি); Intl's own "হা"/"লা" abbreviations are unclear and render badly. */
function formatBnCompact(n: number, currency: string): string {
  const abs = Math.abs(n);
  const units: [number, string][] = [
    [1e7, "কোটি"],
    [1e5, "লাখ"],
    [1e3, "হাজার"],
  ];
  const unit = units.find(([v]) => abs >= v);
  const nf = (x: number, max: number) =>
    new Intl.NumberFormat("bn-BD", { maximumFractionDigits: max }).format(x);
  const symbol = currency === "BDT" ? "৳" : currency;
  const body = unit ? `${nf(Math.round((n / unit[0]) * 10) / 10, 1)} ${unit[1]}` : nf(n, 0);
  return `${symbol}${body}`;
}

export function formatMoney(
  value: Money,
  locale = "en",
  opts: { currency?: string; compact?: boolean; sign?: boolean } = {},
): string {
  const { currency = "BDT", compact = false, sign = false } = opts;
  const n = Number(value ?? 0);
  if (compact && locale === "bn") {
    const out = formatBnCompact(n, currency);
    return sign && n > 0 ? `+${out}` : out;
  }
  const out = new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    notation: compact ? "compact" : "standard",
    minimumFractionDigits: compact ? 0 : Math.abs(n) % 1 === 0 ? 0 : 2,
    maximumFractionDigits: compact ? 1 : 2,
  }).format(n);
  return sign && n > 0 ? `+${out}` : out;
}

export const formatNumber = (value: number, locale = "en", maximumFractionDigits = 1): string =>
  new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits }).format(value);

export const formatPercent = (value: number, locale = "en"): string =>
  new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 0 }).format(Math.round(value)) + "%";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
/** Lets people type amounts with Bangla digits and a Bangla/Arabic decimal mark. */
export const normalizeNumberInput = (s: string): string =>
  s
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .replace(/[,٬،]/g, "")
    .replace(/[٫]/g, ".")
    .trim();

/**
 * A short label for a chart axis: no currency sign. English uses compact units (1.2K, 3M). Bangla keeps plain digits
 * with the local grouping (৬,৮০,০০০), because the compact words (হাজার, লাখ) are too long for an axis.
 */
export function formatAxis(value: number, locale = "en"): string {
  if (locale === "bn") return new Intl.NumberFormat(intlLocale("bn"), { maximumFractionDigits: 0 }).format(value);
  return new Intl.NumberFormat(intlLocale("en"), { notation: "compact", maximumFractionDigits: 1 }).format(value);
}
