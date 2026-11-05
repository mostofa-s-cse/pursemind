import Link from "next/link";
import {
  ArrowLeftRightIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  DownloadIcon,
  FileBarChart2Icon,
  HandCoinsIcon,
  KeyRoundIcon,
  LanguagesIcon,
  LockKeyholeIcon,
  ChartPieIcon,
  ReceiptTextIcon,
  RepeatIcon,
  ScrollTextIcon,
  ShieldCheckIcon,
  TargetIcon,
  Trash2Icon,
  WalletCardsIcon,
  type LucideIcon,
} from "lucide-react";
import { getT } from "@/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoMark } from "@/components/layout/logo";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/money";
import { AiMock, BudgetsMock, FeatureVisual, FloatingCards, PhoneMockup, ReportsMock, WALLET_COLORS, WalletChip } from "./mockups";
import { CountUp } from "./count-up";
import { LandingEffects } from "./landing-effects";
import { Reveal } from "./reveal";
import { ScrollHeader } from "./scroll-header";
import { BrandLogo, type BrandKey } from "@/components/brand-logo";
import { APP_NAME } from "@/lib/brand";
import { SectionHashCleaner, SectionLink } from "./section-link";
import { StickyCta } from "./sticky-cta";
import { CursorEffect } from "@/components/cursor-effect";

const HUES = ["var(--hue-emerald)", "var(--hue-gold)", "var(--hue-sky)", "var(--hue-rose)", "var(--hue-violet)", "var(--hue-orange)"] as const;
const c = (v: string) => ({ "--c": v }) as React.CSSProperties;
const delay = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

/** Bento layout: 6-column grid on desktop; `span` is the column span. */
const FEATURES: { key: string; icon: LucideIcon; hue: string; span: string }[] = [
  { key: "wallets", icon: WalletCardsIcon, hue: HUES[0], span: "md:col-span-4" },
  { key: "goals", icon: TargetIcon, hue: HUES[4], span: "md:col-span-2" },
  { key: "transactions", icon: ReceiptTextIcon, hue: HUES[2], span: "md:col-span-2" },
  { key: "budgets", icon: ChartPieIcon, hue: HUES[1], span: "md:col-span-2" },
  { key: "debts", icon: HandCoinsIcon, hue: HUES[3], span: "md:col-span-2" },
  { key: "recurring", icon: RepeatIcon, hue: HUES[5], span: "md:col-span-2" },
  { key: "reports", icon: FileBarChart2Icon, hue: HUES[2], span: "md:col-span-2" },
  { key: "transfers", icon: ArrowLeftRightIcon, hue: HUES[0], span: "md:col-span-2" },
];

const SECURITY: { key: string; icon: LucideIcon; hue: string }[] = [
  { key: "isolation", icon: LockKeyholeIcon, hue: HUES[0] },
  { key: "noBank", icon: KeyRoundIcon, hue: HUES[1] },
  { key: "bots", icon: ShieldCheckIcon, hue: HUES[2] },
  { key: "log", icon: ScrollTextIcon, hue: HUES[4] },
  { key: "export", icon: DownloadIcon, hue: HUES[5] },
  { key: "delete", icon: Trash2Icon, hue: HUES[3] },
];

const STATS = [
  { key: "tools", value: 8 },
  { key: "languages", value: 2 },
  { key: "exports", value: 3 },
  { key: "passwords", value: 0 },
] as const;

export async function LandingPage() {
  const { t, lng } = await getT("landing");
  const year = new Date().getFullYear();
  // Header controls follow the tone of the section under the header (see ScrollHeader).
  const ghost =
    "group-data-[tone=dark]/header:text-white group-data-[tone=dark]/header:hover:bg-white/10 group-data-[tone=dark]/header:hover:text-white group-data-[tone=light]/header:text-foreground group-data-[tone=light]/header:hover:bg-muted";

  return (
    <div className="relative overflow-x-clip">
      <CursorEffect />
      <LandingEffects />
      <SectionHashCleaner />
      {/* ------------------------------------------------------------ header */}
      <ScrollHeader className="group/header sticky top-0 z-40 border-b border-transparent bg-transparent transition-[background-color,border-color,color,box-shadow] duration-300 data-[tone=dark]:text-white data-[tone=light]:text-foreground data-[scrolled]:shadow-[0_10px_30px_-18px_oklch(0.1_0.03_262/0.45)] data-[scrolled]:backdrop-blur-xl data-[scrolled]:backdrop-saturate-150 data-[scrolled]:data-[tone=dark]:border-white/10 data-[scrolled]:data-[tone=dark]:bg-[oklch(0.14_0.03_262/0.55)] data-[scrolled]:data-[tone=light]:border-border/70 data-[scrolled]:data-[tone=light]:bg-background/70">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 transition-[height] duration-300 group-data-[scrolled]/header:h-14 sm:px-6">
          <Link href="/" aria-label={APP_NAME}>
            <LogoMark />
          </Link>
          <nav className="hidden items-center gap-1 text-sm font-medium group-data-[tone=dark]/header:text-white/70 group-data-[tone=light]/header:text-muted-foreground lg:flex" aria-label="Sections">
            {(["features", "ai", "security", "faq"] as const).map((id) => (
              <SectionLink key={id} section={id} className="rounded-lg px-3 py-2 transition group-data-[tone=dark]/header:hover:bg-white/10 group-data-[tone=dark]/header:hover:text-white group-data-[tone=light]/header:hover:bg-muted group-data-[tone=light]/header:hover:text-foreground">
                {t(`nav.${id}`)}
              </SectionLink>
            ))}
          </nav>
          <div className="flex items-center sm:gap-1">
            <LanguageSwitcher className={ghost} />
            <ThemeToggle className={ghost} />
            <Link href="/login" className={`hidden h-9 items-center rounded-lg px-3 text-sm font-medium transition sm:inline-flex ${ghost}`}>
              {t("nav.login")}
            </Link>
            <Link href="/signup" className="btn-light ms-0.5 inline-flex h-9 items-center whitespace-nowrap rounded-lg px-3 text-sm font-semibold group-data-[tone=light]/header:bg-primary group-data-[tone=light]/header:text-primary-foreground group-data-[tone=light]/header:shadow-none sm:ms-1 sm:px-4">
              {t("nav.signup")}
            </Link>
          </div>
        </div>
      </ScrollHeader>

      <StickyCta primary={t("hero.ctaPrimary")} secondary={t("hero.ctaSecondary")} />

      <main>
        {/* ------------------------------------------------------------ hero */}
        <section data-glow data-tone="dark" className="aurora grain -mt-16 overflow-hidden pt-16 pb-28 lg:pb-36">
          <div className="cursor-glow" aria-hidden="true" />
          <div className="blob aurora-drift start-[-6rem] top-24 size-72 bg-[var(--hue-emerald)] opacity-30" aria-hidden="true" />
          <div className="blob end-[-4rem] top-64 size-80 bg-[var(--hue-violet)] opacity-30" style={{ animationDelay: "-6s" }} aria-hidden="true" />

          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
            <div className="space-y-7 text-center lg:text-start">
              <span className="rise gborder-dark inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-white/85 sm:text-sm" style={c(HUES[0])}>
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--hue-emerald)] opacity-70" />
                  <span className="relative inline-flex size-2 rounded-full bg-[var(--hue-emerald)]" />
                </span>
                {t("hero.badge")}
              </span>
              <h1 className="rise font-display text-balance text-[2.7rem]/[1.06] font-extrabold sm:text-6xl/[1.04] xl:text-7xl/[1.02]" style={delay(80)}>
                {t("hero.title1")} <span className="gradient-text">{t("hero.title2")}</span>
              </h1>
              <p className="rise mx-auto max-w-xl text-pretty text-base text-white/70 sm:text-lg lg:mx-0" style={delay(160)}>
                {t("hero.sub")}
              </p>
              <div className="rise flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start" style={delay(240)}>
                <Link href="/signup" className="btn-light btn-shine inline-flex h-12 items-center justify-center gap-2 rounded-xl px-7 text-base font-semibold">
                  {t("hero.ctaPrimary")}
                  <ArrowRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
                </Link>
                <Link href="/login" className="btn-ghost-dark inline-flex h-12 items-center justify-center rounded-xl px-7 text-base font-medium">
                  {t("hero.ctaSecondary")}
                </Link>
              </div>
              <p className="rise flex items-center justify-center gap-2 text-sm text-white/60 lg:justify-start" style={delay(320)}>
                <ShieldCheckIcon className="size-4 text-[var(--hue-emerald)]" aria-hidden="true" />
                {t("hero.note")}
              </p>
            </div>

            <Reveal className="relative mx-auto h-[33rem] w-full max-w-[34rem] sm:h-[36rem]" delay={150}>
              <div data-tilt className="relative size-full">
                <PhoneMockup t={t} lng={lng} />
                <FloatingCards t={t} lng={lng} />
              </div>
            </Reveal>
          </div>
        </section>

        {/* ------------------------------------------------------------ stats (overlaps the hero) */}
        <section className="relative z-10 mx-auto -mt-16 max-w-5xl px-4 sm:px-6 lg:-mt-20">
          <Reveal className="gborder grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-border/60 shadow-2xl md:grid-cols-4">
            {STATS.map((s, i) => (
              <div key={s.key} className="bg-card px-5 py-6 text-center">
                <p className="font-display text-4xl font-extrabold sm:text-5xl">
                  <span className="gradient-text" style={{ animationDelay: `${-i * 1.5}s` }}>
                    <CountUp value={s.value} locale={lng} />
                  </span>
                </p>
                <p className="mx-auto mt-1.5 max-w-[11rem] text-xs text-muted-foreground sm:text-sm">{t(`stats.${s.key}`)}</p>
              </div>
            ))}
          </Reveal>
        </section>

        {/* ------------------------------------------------------------ wallets strip */}
        <section className="py-14" aria-label={t("strip.title")}>
          <p className="mb-5 text-center text-sm font-medium text-muted-foreground">{t("strip.title")}</p>
          <div className="marquee relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
            <div className="marquee-track gap-4">
              {[0, 1].map((copy) => (
                <div key={copy} className="flex gap-4 pe-4" aria-hidden={copy === 1}>
                  <WalletChip name={t("mock.wallets.bkash")} color={WALLET_COLORS.bkash} brand="bkash" />
                  <WalletChip name={t("mock.wallets.nagad")} color={WALLET_COLORS.nagad} brand="nagad" />
                  <WalletChip name={t("mock.wallets.rocket")} color={WALLET_COLORS.rocket} brand="rocket" />
                  <WalletChip name="Upay" color={WALLET_COLORS.upay} brand="upay" />
                  <WalletChip name={t("strip.bank")} color="#0e7490" />
                  <WalletChip name={t("mock.wallets.cash")} color="#059669" />
                  <WalletChip name={t("strip.savings")} color="#b45309" />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ features (bento) */}
        <section id="features" className="mx-auto max-w-7xl scroll-mt-20 px-4 pb-24 pt-6 sm:px-6 lg:pb-32">
          <Reveal className="mx-auto max-w-2xl space-y-4 text-center">
            <span className="eyebrow" style={c(HUES[0])}>{t("features.kicker")}</span>
            <h2 className="font-display text-balance text-3xl font-extrabold sm:text-5xl">{t("features.title")}</h2>
            <p className="text-muted-foreground sm:text-lg">{t("features.subtitle")}</p>
          </Reveal>
          <ul className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-6">
            {FEATURES.map((f, i) => (
              <Reveal as="li" key={f.key} delay={(i % 3) * 90} className={cn("min-w-0", f.span)}>
                <article className="gborder glow-corner bento group flex h-full min-w-0 flex-col rounded-3xl p-6" style={c(f.hue)}>
                  <div className="relative flex items-center gap-3">
                    <span className="icon-chip-solid size-11 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                      <f.icon className="size-5" aria-hidden="true" />
                    </span>
                    <h3 className="font-display text-lg font-bold">{t(`features.items.${f.key}.title`)}</h3>
                  </div>
                  <p className="relative mt-3 text-sm leading-relaxed text-muted-foreground">{t(`features.items.${f.key}.body`)}</p>
                  <div className="relative mt-auto">
                    <FeatureVisual k={f.key} t={t} lng={lng} />
                  </div>
                </article>
              </Reveal>
            ))}
          </ul>
        </section>

        {/* ------------------------------------------------------------ spotlights */}
        <section className="mx-auto max-w-7xl space-y-24 px-4 pb-24 sm:px-6 lg:space-y-36">
          <Spotlight kicker={t("budgets.kicker")} hue={HUES[1]} title={t("budgets.title")} body={t("budgets.body")} points={t("budgets.points", { returnObjects: true }) as string[]}>
            <BudgetsMock t={t} lng={lng} />
          </Spotlight>
          <div id="ai" className="scroll-mt-24">
            <Spotlight flip kicker={t("ai.kicker")} hue={HUES[4]} title={t("ai.title")} body={t("ai.body")} points={t("ai.points", { returnObjects: true }) as string[]}>
              <AiMock t={t} lng={lng} />
            </Spotlight>
          </div>
          <Spotlight kicker={t("reports.kicker")} hue={HUES[2]} title={t("reports.title")} body={t("reports.body")} points={[]}>
            <ReportsMock t={t} lng={lng} />
          </Spotlight>
        </section>

        {/* ------------------------------------------------------------ language */}
        <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
          <Reveal tone="dark" className="aurora grain overflow-hidden rounded-[2rem] px-6 py-12 sm:px-12 sm:py-16">
            <div className="grid items-center gap-10 lg:grid-cols-2">
              <div className="space-y-4 text-center lg:text-start">
                <span className="eyebrow" style={c(HUES[1])}>
                  <LanguagesIcon className="size-4" aria-hidden="true" />
                  {t("bn.kicker")}
                </span>
                <h2 className="font-display text-3xl font-extrabold sm:text-5xl">{t("bn.title")}</h2>
                <p className="mx-auto max-w-lg text-white/70 sm:text-lg lg:mx-0">{t("bn.body")}</p>
              </div>
              {/* Both languages side by side on purpose: this card demonstrates the switch, so its labels are fixed. */}
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  { lang: "en", label: "Total balance", value: formatMoney(124580, "en"), hue: HUES[0] },
                  { lang: "bn", label: "মোট ব্যালেন্স", value: formatMoney(124580, "bn"), hue: HUES[4] },
                ].map((card, i) => (
                  <div key={card.lang} lang={card.lang} className={cn("gborder-dark float rounded-2xl p-5", i === 1 && "sm:translate-y-6")} style={{ ...c(card.hue), "--t": `${7 + i}s`, "--d": `${-i * 2}s` } as React.CSSProperties}>
                    <p className="text-xs text-white/60">{card.label}</p>
                    <p className="gradient-text mt-1 text-3xl font-bold">{card.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </section>

        {/* ------------------------------------------------------------ how it works */}
        <section className="relative isolate overflow-hidden py-20 lg:py-28">
          <div className="mesh absolute inset-0 -z-10 opacity-60" aria-hidden="true" />
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Reveal className="space-y-4 text-center">
              <span className="eyebrow" style={c(HUES[2])}>{t("how.kicker")}</span>
              <h2 className="font-display text-balance text-3xl font-extrabold sm:text-5xl">{t("how.title")}</h2>
            </Reveal>
            <ol className="relative mt-14 grid gap-5 md:grid-cols-3">
              {(["one", "two", "three"] as const).map((k, i) => (
                <Reveal as="li" key={k} delay={i * 130}>
                  <div className="gborder glow-corner bento relative h-full overflow-hidden rounded-3xl p-7" style={c(HUES[[0, 2, 4][i]])}>
                    <span className="font-display pointer-events-none absolute -end-2 -top-6 text-[9rem] font-extrabold leading-none opacity-[0.07]" aria-hidden="true">
                      {new Intl.NumberFormat(lng === "bn" ? "bn-BD" : "en").format(i + 1)}
                    </span>
                    <span className="icon-chip-solid relative size-12 text-lg font-bold">{new Intl.NumberFormat(lng === "bn" ? "bn-BD" : "en").format(i + 1)}</span>
                    <h3 className="font-display relative mt-5 text-xl font-bold">{t(`how.steps.${k}.title`)}</h3>
                    <p className="relative mt-2 text-sm leading-relaxed text-muted-foreground">{t(`how.steps.${k}.body`)}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* ------------------------------------------------------------ security */}
        <section id="security" data-glow data-tone="dark" className="aurora grain scroll-mt-16 overflow-hidden py-20 lg:py-28">
          <div className="cursor-glow" aria-hidden="true" />
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr]">
            <Reveal className="space-y-5 text-center lg:text-start">
              <div className="relative mx-auto grid size-28 place-items-center lg:mx-0">
                <span className="absolute inset-0 rounded-[2rem]" style={{ animation: "ring-pulse 2.4s ease-out infinite", ["--pulse" as string]: "oklch(0.72 0.17 163 / 0.45)" }} aria-hidden="true" />
                <span className="icon-chip-solid size-24 !rounded-[1.75rem]" style={c(HUES[0])}>
                  <ShieldCheckIcon className="size-12" aria-hidden="true" />
                </span>
              </div>
              <span className="eyebrow" style={c(HUES[0])}>{t("security.kicker")}</span>
              <h2 className="font-display text-balance text-3xl font-extrabold sm:text-5xl">{t("security.title")}</h2>
              <p className="text-white/70 sm:text-lg">{t("security.body")}</p>
            </Reveal>
            <ul className="grid gap-4 sm:grid-cols-2">
              {SECURITY.map((s, i) => (
                <Reveal as="li" key={s.key} delay={(i % 2) * 100 + Math.floor(i / 2) * 80}>
                  <div className="gborder-dark glow-corner bento flex h-full gap-4 rounded-2xl p-5" style={c(s.hue)}>
                    <span className="icon-chip-solid relative size-11">
                      <s.icon className="size-5" aria-hidden="true" />
                    </span>
                    <div className="relative">
                      <h3 className="font-display font-bold">{t(`security.items.${s.key}.title`)}</h3>
                      <p className="mt-1 text-sm text-white/65">{t(`security.items.${s.key}.body`)}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------------------ faq */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
          <Reveal className="mb-10 space-y-4 text-center">
            <span className="eyebrow" style={c(HUES[4])}>{t("faq.kicker")}</span>
            <h2 className="font-display text-3xl font-extrabold sm:text-5xl">{t("faq.title")}</h2>
          </Reveal>
          <div className="space-y-3">
            {(["bank", "wallets", "ai", "export", "delete"] as const).map((k, i) => (
              <Reveal key={k} delay={i * 60}>
                <details className="gborder group rounded-2xl px-5 py-4 transition-shadow open:shadow-xl" style={c(HUES[i % HUES.length])}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                    {t(`faq.items.${k}.q`)}
                    <span className="icon-chip size-8 !rounded-full transition-transform duration-300 group-open:rotate-180">
                      <ChevronDownIcon className="size-4" aria-hidden="true" />
                    </span>
                  </summary>
                  <p className="pt-3 text-sm leading-relaxed text-muted-foreground">{t(`faq.items.${k}.a`)}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------ final CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
          <Reveal tone="dark" className="aurora grain relative overflow-hidden rounded-[2rem] px-6 py-16 text-center sm:px-12 sm:py-20">
            <div className="blob aurora-drift -end-10 -top-16 size-64 bg-[var(--hue-gold)] opacity-40" aria-hidden="true" />
            <div className="blob -bottom-20 -start-10 size-64 bg-[var(--hue-rose)] opacity-35" style={{ animationDelay: "-8s" }} aria-hidden="true" />
            {(
              [
                ["bkash", "start-[7%] top-[16%]", "-10deg", "8s", "0s"],
                ["nagad", "end-[8%] top-[20%]", "8deg", "9s", "-3s"],
                ["rocket", "bottom-[14%] start-[13%]", "6deg", "7s", "-5s"],
                ["upay", "bottom-[18%] end-[14%]", "-6deg", "8.5s", "-2s"],
              ] as [BrandKey, string, string, string, string][]
            ).map(([b, pos, r, dur, d]) => (
              <div key={b} className={`float absolute hidden ${pos} lg:block`} style={{ "--r": r, "--t": dur, "--d": d, transform: `rotate(${r})` } as React.CSSProperties} aria-hidden="true">
                <span className="block rounded-[1.35rem] bg-white/10 p-1.5 shadow-[0_20px_40px_-18px_rgb(0_0_0/0.6)] ring-1 ring-white/20 backdrop-blur-md">
                  <BrandLogo brand={b} alt="" className="size-14 !rounded-2xl" />
                </span>
              </div>
            ))}
            <div className="relative space-y-6">
              <h2 className="font-display mx-auto max-w-2xl text-balance text-3xl font-extrabold sm:text-5xl">{t("cta.title")}</h2>
              <p className="mx-auto max-w-lg text-white/70 sm:text-lg">{t("cta.body")}</p>
              <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
                <Link href="/signup" className="btn-light btn-shine inline-flex h-12 items-center justify-center gap-2 rounded-xl px-7 text-base font-semibold">
                  {t("cta.button")}
                  <ArrowRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
                </Link>
                <Link href="/login" className="btn-ghost-dark inline-flex h-12 items-center justify-center rounded-xl px-7 text-base font-medium">
                  {t("cta.secondary")}
                </Link>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      {/* ------------------------------------------------------------ footer */}
      <footer className="border-t border-border/60">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="space-y-3">
            <LogoMark />
            <p className="max-w-xs text-sm font-medium">{t("footer.tagline")}</p>
            <p className="max-w-xs text-xs text-muted-foreground">{t("footer.meaning")}</p>
          </div>
          <FooterColumn title={t("footer.product")}>
            <SectionLink section="features">{t("nav.features")}</SectionLink>
            <SectionLink section="ai">{t("nav.ai")}</SectionLink>
            <SectionLink section="security">{t("nav.security")}</SectionLink>
            <SectionLink section="faq">{t("nav.faq")}</SectionLink>
          </FooterColumn>
          <FooterColumn title={t("footer.account")}>
            <Link href="/signup">{t("nav.signup")}</Link>
            <Link href="/login">{t("nav.login")}</Link>
          </FooterColumn>
          <FooterColumn title={t("footer.legal")}>
            <Link href="/terms">{t("footer.terms")}</Link>
            <Link href="/privacy">{t("footer.privacy")}</Link>
          </FooterColumn>
        </div>
        <div className="border-t border-border/60 py-5 text-center text-xs text-muted-foreground">{t("footer.rights", { year })}</div>
      </footer>
    </div>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <nav className="space-y-3 text-sm" aria-label={title}>
      <p className="font-semibold">{title}</p>
      <div className="flex flex-col gap-2 text-muted-foreground [&>a]:w-fit [&>a:hover]:text-foreground">{children}</div>
    </nav>
  );
}

function Spotlight({
  kicker,
  title,
  body,
  points,
  hue,
  flip,
  children,
}: {
  kicker: string;
  title: string;
  body: string;
  points: string[];
  hue: string;
  flip?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <Reveal className={cn("space-y-5", flip && "lg:order-2")}>
        <span className="eyebrow" style={c(hue)}>{kicker}</span>
        <h2 className="font-display text-balance text-3xl font-extrabold sm:text-5xl">{title}</h2>
        <p className="text-muted-foreground sm:text-lg">{body}</p>
        {points.length > 0 && (
          <ul className="space-y-3 pt-1">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3">
                <span className="icon-chip-solid mt-0.5 size-6 !rounded-full" style={c(hue)}>
                  <CheckIcon className="size-3.5" aria-hidden="true" />
                </span>
                <span>{p}</span>
              </li>
            ))}
          </ul>
        )}
      </Reveal>
      <Reveal delay={120}>
        <div className="stage" style={c(hue)}>
          <div className={flip ? "tilt-rev" : "tilt"}>{children}</div>
        </div>
      </Reveal>
    </div>
  );
}
