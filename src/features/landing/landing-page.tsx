import Link from "next/link";
import {
  ArrowLeftRightIcon,
  ArrowRightIcon,
  BanknoteIcon,
  BusIcon,
  CheckIcon,
  DownloadIcon,
  FileBarChart2Icon,
  HandCoinsIcon,
  KeyRoundIcon,
  LandmarkIcon,
  LanguagesIcon,
  LockKeyholeIcon,
  PiggyBankIcon,
  PlusIcon,
  ReceiptTextIcon,
  RepeatIcon,
  ScrollTextIcon,
  ShieldCheckIcon,
  ShoppingBasketIcon,
  TargetIcon,
  Trash2Icon,
  WalletCardsIcon,
  WalletIcon,
  WifiIcon,
  type LucideIcon,
} from "lucide-react";
import { getT } from "@/i18n/server";
import { BrandLogo, type BrandKey } from "@/components/brand-logo";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { AiMock, BudgetsMock, ReportsMock } from "./mockups";
import { CountUp } from "./count-up";
import { LandingEffects } from "./landing-effects";
import { PublicFooter, PublicHeader } from "./public-chrome";
import { Reveal } from "./reveal";

export const FEATURES: { key: string; icon: LucideIcon }[] = [
  { key: "wallets", icon: WalletCardsIcon },
  { key: "transactions", icon: ReceiptTextIcon },
  { key: "budgets", icon: PiggyBankIcon },
  { key: "goals", icon: TargetIcon },
  { key: "debts", icon: HandCoinsIcon },
  { key: "recurring", icon: RepeatIcon },
  { key: "reports", icon: FileBarChart2Icon },
  { key: "transfers", icon: ArrowLeftRightIcon },
];

export const SECURITY: { key: string; icon: LucideIcon }[] = [
  { key: "isolation", icon: LockKeyholeIcon },
  { key: "noBank", icon: KeyRoundIcon },
  { key: "bots", icon: ShieldCheckIcon },
  { key: "log", icon: ScrollTextIcon },
  { key: "export", icon: DownloadIcon },
  { key: "delete", icon: Trash2Icon },
];

export const STATS = [
  { key: "tools", value: 8 },
  { key: "languages", value: 2 },
  { key: "exports", value: 3 },
  { key: "passwords", value: 0 },
] as const;

export const BRANDS: BrandKey[] = ["bkash", "nagad", "rocket", "upay"];

export type T = Awaited<ReturnType<typeof getT>>["t"];

/** Section heading: small label, title, optional lead. Left-aligned by default, like an editorial page. */
export function SectionHead({ kicker, title, lead, center }: { kicker: string; title: string; lead?: string; center?: boolean }) {
  return (
    <Reveal className={cn("max-w-2xl space-y-3", center && "mx-auto text-center")}>
      <p className="text-sm font-semibold text-primary">{kicker}</p>
      <h2 className="font-display text-balance text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      {lead && <p className="text-pretty text-muted-foreground sm:text-lg">{lead}</p>}
    </Reveal>
  );
}

/**
 * The hero's product preview: a plain app window with the dashboard's real building blocks (balance, wallets with
 * their logos, a week of spending, recent rows). Sample data, labelled as such.
 */
export function ProductPreview({ t, lng }: { t: T; lng: string }) {
  const wallets: { b: BrandKey | null; name: string; amount: number }[] = [
    { b: "bkash", name: t("mock.wallets.bkash"), amount: 38200 },
    { b: "nagad", name: t("mock.wallets.nagad"), amount: 21450 },
    { b: "rocket", name: t("mock.wallets.rocket"), amount: 9800 },
    { b: null, name: t("mock.wallets.cash"), amount: 55130 },
  ];
  const week = [42, 64, 38, 80, 55, 92, 60];
  const rows = [
    { icon: ShoppingBasketIcon, label: t("mock.groceries"), when: t("mock.today"), amount: -1840, tone: "bg-[#16a34a]/12 text-[#16a34a]" },
    { icon: BanknoteIcon, label: t("mock.salary"), when: t("mock.yesterday"), amount: 45000, tone: "bg-income/12 text-income" },
    { icon: BusIcon, label: t("mock.transport"), when: t("mock.yesterday"), amount: -120, tone: "bg-[#0ea5e9]/12 text-[#0ea5e9]" },
    { icon: WifiIcon, label: t("mock.internet"), when: t("mock.yesterday"), amount: -1200, tone: "bg-[#06b6d4]/12 text-[#06b6d4]" },
  ];

  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-[0_40px_100px_-40px_oklch(0.25_0.06_258/0.45)] ring-1 ring-black/[0.02]">
      {/* window chrome */}
      <div className="flex items-center gap-2 border-b bg-muted/50 px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden="true">
          <i className="size-2.5 rounded-full bg-[#ff5f57]" />
          <i className="size-2.5 rounded-full bg-[#febc2e]" />
          <i className="size-2.5 rounded-full bg-[#28c840]" />
        </span>
        <span className="mx-auto rounded-md bg-background px-3 py-0.5 text-[0.7rem] text-muted-foreground ring-1 ring-border">hisabai.app/dashboard</span>
        <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[0.65rem] font-medium text-[color-mix(in_oklch,var(--gold)_60%,var(--foreground))]">{t("mock.sample")}</span>
      </div>

      <div className="grid gap-3 p-4 sm:grid-cols-[1.25fr_1fr] sm:p-5">
        <div className="space-y-3">
          <div className="rounded-xl bg-[oklch(0.2_0.035_258)] p-4 text-white">
            <p className="text-xs text-white/60">{t("mock.total")}</p>
            <p className="num mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              <CountUp value={124580} locale={lng} prefix="৳ " />
            </p>
            <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[0.7rem] text-[oklch(0.82_0.14_163)]">{t("mock.growth")}</p>
          </div>
          <ul className="grid grid-cols-2 gap-2">
            {wallets.map((w) => (
              <li key={w.name} className="flex items-center gap-2.5 rounded-xl border p-2.5">
                {w.b ? (
                  <BrandLogo brand={w.b} alt="" className="size-8 !rounded-lg" />
                ) : (
                  <span className="grid size-8 place-items-center rounded-lg bg-income/12 text-income">
                    <WalletIcon className="size-4" aria-hidden="true" />
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-xs text-muted-foreground">{w.name}</span>
                  <span className="num block text-sm font-semibold">{formatMoney(w.amount, lng, { compact: true })}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl border p-3">
            <p className="text-xs font-medium text-muted-foreground">{t("reports.expense")}</p>
            <div className="mt-2 flex h-20 items-end gap-1.5" aria-hidden="true">
              {week.map((h, i) => (
                <span key={i} className={cn("grow-y flex-1 rounded-t-[4px]", i === 5 ? "bg-primary" : "bg-primary/20")} style={{ height: `${h}%`, ["--d" as string]: `${0.4 + i * 0.06}s` }} />
              ))}
            </div>
          </div>
          <ul className="divide-y rounded-xl border">
            {rows.map((r) => (
              <li key={r.label} className="flex items-center gap-2.5 px-3 py-2">
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg", r.tone)}>
                  <r.icon className="size-3.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium">{r.label}</span>
                  <span className="block text-[0.65rem] text-muted-foreground">{r.when}</span>
                </span>
                <span className={cn("num text-xs font-semibold", r.amount > 0 ? "text-income" : "text-expense")}>{formatMoney(r.amount, lng, { sign: true })}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export async function LandingPage() {
  const { t, lng } = await getT("landing");
  const n = (v: number) => new Intl.NumberFormat(lng === "bn" ? "bn-BD" : "en").format(v);

  return (
    <div className="relative overflow-x-clip bg-background">
      <LandingEffects />
      <PublicHeader />

      <main>
        {/* ------------------------------------------------------------ hero */}
        <section className="relative isolate">
          {/* Faint grid that fades out: texture without colour noise. */}
          <div className="grid-dots absolute inset-0 -z-10 opacity-60 [mask-image:radial-gradient(70%_60%_at_50%_0%,black,transparent)]" aria-hidden="true" />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-12 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:gap-14 lg:pb-28 lg:pt-20">
            <div className="space-y-7 text-center lg:text-start">
              <span className="rise inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm sm:text-sm">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                {t("hero.badge")}
              </span>
              <h1 className="rise font-display text-balance text-[2.6rem]/[1.05] font-bold tracking-tight sm:text-6xl/[1.04]" style={{ ["--d" as string]: "80ms" }}>
                {t("hero.title1")} <span className="text-primary">{t("hero.title2")}</span>
              </h1>
              <p className="rise mx-auto max-w-xl text-pretty text-base text-muted-foreground sm:text-lg lg:mx-0" style={{ ["--d" as string]: "160ms" }}>
                {t("hero.sub")}
              </p>
              <div className="rise flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start" style={{ ["--d" as string]: "240ms" }}>
                <Link href="/signup" className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-base font-semibold text-primary-foreground shadow-[0_10px_24px_-12px_var(--primary)] transition-colors hover:bg-primary/90 sm:w-auto">
                  {t("hero.ctaPrimary")}
                  <ArrowRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
                </Link>
                <Link href="/login" className="inline-flex h-12 w-full items-center justify-center rounded-xl border bg-card px-6 text-base font-medium transition-colors hover:bg-muted sm:w-auto">
                  {t("hero.ctaSecondary")}
                </Link>
              </div>
              <p className="rise flex items-center justify-center gap-2 text-sm text-muted-foreground lg:justify-start" style={{ ["--d" as string]: "320ms" }}>
                <ShieldCheckIcon className="size-4 text-primary" aria-hidden="true" />
                {t("hero.note")}
              </p>
            </div>

            <Reveal delay={150}>
              <div data-tilt>
                <ProductPreview t={t} lng={lng} />
              </div>
            </Reveal>
          </div>
        </section>

        {/* ------------------------------------------------------------ wallets + stats */}
        <section className="border-y bg-muted/30">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <div className="flex flex-col items-center gap-5 lg:flex-row lg:justify-between">
              <p className="text-sm font-medium text-muted-foreground">{t("strip.title")}</p>
              <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
                {BRANDS.map((b) => (
                  <li key={b} className="flex items-center gap-2 text-sm font-semibold">
                    <BrandLogo brand={b} alt="" className="size-8 !rounded-lg" />
                    {b === "upay" ? "Upay" : t(`mock.wallets.${b}`)}
                  </li>
                ))}
                <li className="flex items-center gap-2 text-sm font-semibold">
                  <span className="grid size-8 place-items-center rounded-lg border bg-card text-muted-foreground">
                    <LandmarkIcon className="size-4" aria-hidden="true" />
                  </span>
                  {t("strip.bank")}
                </li>
              </ul>
            </div>
            <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border md:grid-cols-4">
              {STATS.map((s) => (
                <div key={s.key} className="bg-card px-5 py-6">
                  <dt className="text-sm text-muted-foreground">{t(`stats.${s.key}`)}</dt>
                  <dd className="num mt-1 text-3xl font-bold tracking-tight">
                    <CountUp value={s.value} locale={lng} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ------------------------------------------------------------ features */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24 sm:px-6 lg:py-28">
          <SectionHead kicker={t("features.kicker")} title={t("features.title")} lead={t("features.subtitle")} />
          <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f, i) => (
              <Reveal as="li" key={f.key} delay={(i % 4) * 70} className="bg-card">
                <article className="bento group relative h-full p-6 transition-colors hover:bg-muted/40" style={{ ["--c" as string]: "var(--primary)" }}>
                  <span className="relative grid size-10 place-items-center rounded-xl border bg-background text-primary transition-colors group-hover:border-primary/40">
                    <f.icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="relative mt-5 font-semibold">{t(`features.items.${f.key}.title`)}</h3>
                  <p className="relative mt-1.5 text-sm leading-relaxed text-muted-foreground">{t(`features.items.${f.key}.body`)}</p>
                </article>
              </Reveal>
            ))}
          </ul>
        </section>

        {/* ------------------------------------------------------------ spotlights */}
        <section className="border-t bg-muted/30">
          <div className="mx-auto max-w-6xl space-y-24 px-4 py-24 sm:px-6 lg:space-y-32 lg:py-28">
            <Spotlight kicker={t("budgets.kicker")} title={t("budgets.title")} body={t("budgets.body")} points={t("budgets.points", { returnObjects: true }) as string[]}>
              <BudgetsMock t={t} lng={lng} />
            </Spotlight>
            <div id="ai" className="scroll-mt-24">
              <Spotlight flip kicker={t("ai.kicker")} title={t("ai.title")} body={t("ai.body")} points={t("ai.points", { returnObjects: true }) as string[]}>
                <AiMock t={t} lng={lng} />
              </Spotlight>
            </div>
            <Spotlight kicker={t("reports.kicker")} title={t("reports.title")} body={t("reports.body")} points={[]}>
              <ReportsMock t={t} lng={lng} />
            </Spotlight>
          </div>
        </section>

        {/* ------------------------------------------------------------ how it works + language */}
        <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-28">
          <SectionHead kicker={t("how.kicker")} title={t("how.title")} center />
          <ol className="mt-14 grid gap-8 md:grid-cols-3 md:gap-6">
            {(["one", "two", "three"] as const).map((k, i) => (
              <Reveal as="li" key={k} delay={i * 110} className="relative text-center md:text-start">
                {/* connector between the steps on wide screens */}
                {i < 2 && <span className="absolute start-14 top-5 hidden h-px w-[calc(100%-2.5rem)] bg-border md:block" aria-hidden="true" />}
                <span className="relative mx-auto grid size-10 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground ring-8 ring-background md:mx-0">{n(i + 1)}</span>
                <h3 className="mt-5 font-semibold">{t(`how.steps.${k}.title`)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t(`how.steps.${k}.body`)}</p>
              </Reveal>
            ))}
          </ol>

          <Reveal className="mt-20 grid items-center gap-8 rounded-2xl border bg-card p-6 sm:p-10 lg:grid-cols-[1fr_auto]">
            <div className="space-y-3 text-center lg:text-start">
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                <LanguagesIcon className="size-4" aria-hidden="true" />
                {t("bn.kicker")}
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{t("bn.title")}</h2>
              <p className="mx-auto max-w-xl text-muted-foreground lg:mx-0">{t("bn.body")}</p>
            </div>
            {/* Both languages side by side on purpose: this card demonstrates the switch, so its labels are fixed. */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { lang: "en", label: "Total balance", value: formatMoney(124580, "en") },
                { lang: "bn", label: "মোট ব্যালেন্স", value: formatMoney(124580, "bn") },
              ].map((c) => (
                <div key={c.lang} lang={c.lang} className="rounded-xl border bg-background px-4 py-3">
                  <p className="text-xs text-muted-foreground">{c.label}</p>
                  <p className="num mt-0.5 text-xl font-semibold">{c.value}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </section>

        {/* ------------------------------------------------------------ security (solid ink, no glow) */}
        <section id="security" className="scroll-mt-16 bg-[oklch(0.18_0.035_258)] text-white">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:py-28">
            <Reveal className="space-y-4">
              <p className="text-sm font-semibold text-[oklch(0.8_0.14_163)]">{t("security.kicker")}</p>
              <h2 className="font-display text-balance text-3xl font-bold tracking-tight sm:text-4xl">{t("security.title")}</h2>
              <p className="text-white/65 sm:text-lg">{t("security.body")}</p>
            </Reveal>
            <ul className="grid gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-2">
              {SECURITY.map((s, i) => (
                <Reveal as="li" key={s.key} delay={(i % 2) * 80} className="bg-[oklch(0.18_0.035_258)]">
                  <div className="flex h-full gap-4 p-5">
                    <s.icon className="mt-0.5 size-5 shrink-0 text-[oklch(0.8_0.14_163)]" aria-hidden="true" />
                    <div>
                      <h3 className="font-semibold">{t(`security.items.${s.key}.title`)}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-white/60">{t(`security.items.${s.key}.body`)}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------------------ faq */}
        <section id="faq" className="mx-auto grid max-w-6xl scroll-mt-20 gap-10 px-4 py-24 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:py-28">
          <SectionHead kicker={t("faq.kicker")} title={t("faq.title")} />
          <div className="divide-y rounded-2xl border bg-card">
            {(["bank", "wallets", "ai", "export", "delete"] as const).map((k) => (
              <details key={k} className="group px-5 py-1">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium outline-none focus-visible:text-primary [&::-webkit-details-marker]:hidden">
                  {t(`faq.items.${k}.q`)}
                  <PlusIcon className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-45" aria-hidden="true" />
                </summary>
                <p className="pb-4 text-sm leading-relaxed text-muted-foreground">{t(`faq.items.${k}.a`)}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------ final CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <Reveal className="relative overflow-hidden rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12 sm:py-16">
            <div className="grid-dots absolute inset-0 opacity-20 [mask-image:radial-gradient(60%_80%_at_50%_50%,black,transparent)]" aria-hidden="true" />
            <div className="relative space-y-6">
              <div className="flex justify-center -space-x-2" aria-hidden="true">
                {BRANDS.map((b) => (
                  <BrandLogo key={b} brand={b} alt="" className="size-10 !rounded-xl ring-2 ring-primary" />
                ))}
              </div>
              <h2 className="font-display mx-auto max-w-2xl text-balance text-3xl font-bold tracking-tight sm:text-4xl">{t("cta.title")}</h2>
              <p className="mx-auto max-w-lg opacity-85 sm:text-lg">{t("cta.body")}</p>
              <div className="flex flex-col items-center justify-center gap-3 pt-1 sm:flex-row">
                <Link href="/signup" className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-6 text-base font-semibold text-[oklch(0.25_0.05_165)] shadow-sm transition-colors hover:bg-white/90 sm:w-auto">
                  {t("cta.button")}
                  <ArrowRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
                </Link>
                <Link href="/login" className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-white/30 px-6 text-base font-medium transition-colors hover:bg-white/10 sm:w-auto">
                  {t("cta.secondary")}
                </Link>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

function Spotlight({ kicker, title, body, points, flip, children }: { kicker: string; title: string; body: string; points: string[]; flip?: boolean; children: React.ReactNode }) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <Reveal className={cn("space-y-4", flip && "lg:order-2")}>
        <p className="text-sm font-semibold text-primary">{kicker}</p>
        <h2 className="font-display text-balance text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
        <p className="text-pretty text-muted-foreground sm:text-lg">{body}</p>
        {points.length > 0 && (
          <ul className="space-y-2.5 pt-2">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3 text-sm sm:text-base">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
                  <CheckIcon className="size-3" aria-hidden="true" />
                </span>
                {p}
              </li>
            ))}
          </ul>
        )}
      </Reveal>
      <Reveal delay={120}>
        <div className="rounded-2xl border bg-background p-4 shadow-[0_30px_80px_-50px_oklch(0.25_0.06_258/0.5)] sm:p-6">{children}</div>
      </Reveal>
    </div>
  );
}
