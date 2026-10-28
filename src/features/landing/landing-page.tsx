import Link from "next/link";
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  FileBarChart2Icon,
  HandCoinsIcon,
  KeyRoundIcon,
  LanguagesIcon,
  LockKeyholeIcon,
  PiggyBankIcon,
  ReceiptTextIcon,
  RepeatIcon,
  ScrollTextIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TargetIcon,
  Trash2Icon,
  WalletCardsIcon,
  ArrowLeftRightIcon,
  DownloadIcon,
  type LucideIcon,
} from "lucide-react";
import { getT } from "@/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoMark } from "@/components/layout/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AiMock, BudgetsMock, FloatingCards, PhoneMockup, ReportsMock, WALLET_COLORS, WalletChip } from "./mockups";
import { Reveal } from "./reveal";

const HUES = ["var(--hue-emerald)", "var(--hue-gold)", "var(--hue-sky)", "var(--hue-rose)", "var(--hue-violet)", "var(--hue-orange)"] as const;
const c = (v: string) => ({ "--c": v }) as React.CSSProperties;

const FEATURES: { key: string; icon: LucideIcon; hue: string }[] = [
  { key: "wallets", icon: WalletCardsIcon, hue: HUES[0] },
  { key: "transactions", icon: ReceiptTextIcon, hue: HUES[2] },
  { key: "budgets", icon: PiggyBankIcon, hue: HUES[1] },
  { key: "goals", icon: TargetIcon, hue: HUES[4] },
  { key: "debts", icon: HandCoinsIcon, hue: HUES[3] },
  { key: "recurring", icon: RepeatIcon, hue: HUES[5] },
  { key: "reports", icon: FileBarChart2Icon, hue: HUES[2] },
  { key: "transfers", icon: ArrowLeftRightIcon, hue: HUES[0] },
];

const SECURITY: { key: string; icon: LucideIcon; hue: string }[] = [
  { key: "isolation", icon: LockKeyholeIcon, hue: HUES[0] },
  { key: "noBank", icon: KeyRoundIcon, hue: HUES[1] },
  { key: "bots", icon: ShieldCheckIcon, hue: HUES[2] },
  { key: "log", icon: ScrollTextIcon, hue: HUES[4] },
  { key: "export", icon: DownloadIcon, hue: HUES[5] },
  { key: "delete", icon: Trash2Icon, hue: HUES[3] },
];

const ctaPrimary = cn("grad-btn inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold");

export async function LandingPage() {
  const { t, lng } = await getT("landing");
  const year = new Date().getFullYear();

  return (
    <div className="relative overflow-x-clip">
      {/* ------------------------------------------------------------ header */}
      <header className="sticky top-0 z-40 border-b border-border/40 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" aria-label="Hisabai">
            <LogoMark />
          </Link>
          <nav className="hidden items-center gap-1 text-sm font-medium text-muted-foreground lg:flex" aria-label="Sections">
            {(["features", "ai", "security", "faq"] as const).map((id) => (
              <a key={id} href={`#${id}`} className="rounded-lg px-3 py-2 hover:bg-muted hover:text-foreground">
                {t(`nav.${id}`)}
              </a>
            ))}
          </nav>
          <div className="flex items-center sm:gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
            <Link href="/login" className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "hidden sm:inline-flex")}>
              {t("nav.login")}
            </Link>
            <Link href="/signup" className="grad-btn ms-0.5 inline-flex h-9 items-center whitespace-nowrap rounded-lg px-3 text-sm font-semibold sm:ms-1 sm:px-4">
              {t("nav.signup")}
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* ------------------------------------------------------------ hero */}
        <section className="relative isolate">
          <div className="mesh absolute inset-0 -z-10" aria-hidden="true" />
          <div className="grid-dots absolute inset-0 -z-10" aria-hidden="true" />
          <div className="blob -z-10 -start-24 top-10 size-72 bg-[var(--hue-emerald)]" aria-hidden="true" />
          <div className="blob -z-10 -end-16 top-48 size-80 bg-[var(--hue-violet)]" style={{ animationDelay: "-6s" }} aria-hidden="true" />

          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-12 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-20">
            <div className="space-y-7 text-center lg:text-start">
              <span className="rise glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium sm:text-sm">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--hue-emerald)] opacity-70" />
                  <span className="relative inline-flex size-2 rounded-full bg-[var(--hue-emerald)]" />
                </span>
                {t("hero.badge")}
              </span>
              <h1 className="rise text-balance text-[2.6rem]/[1.08] font-bold tracking-tight sm:text-6xl/[1.05]" style={{ "--d": "0.08s" } as React.CSSProperties}>
                {t("hero.title1")} <span className="gradient-text">{t("hero.title2")}</span>
              </h1>
              <p className="rise mx-auto max-w-xl text-pretty text-base text-muted-foreground sm:text-lg lg:mx-0" style={{ "--d": "0.16s" } as React.CSSProperties}>
                {t("hero.sub")}
              </p>
              <div className="rise flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start" style={{ "--d": "0.24s" } as React.CSSProperties}>
                <Link href="/signup" className={ctaPrimary}>
                  {t("hero.ctaPrimary")}
                  <ArrowRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
                </Link>
                <Link href="/login" className={cn(buttonVariants({ variant: "outline" }), "glass h-12 rounded-xl px-6 text-base font-medium")}>
                  {t("hero.ctaSecondary")}
                </Link>
              </div>
              <p className="rise flex items-center justify-center gap-2 text-sm text-muted-foreground lg:justify-start" style={{ "--d": "0.32s" } as React.CSSProperties}>
                <ShieldCheckIcon className="size-4 text-[var(--hue-emerald)]" aria-hidden="true" />
                {t("hero.note")}
              </p>
            </div>

            <Reveal className="relative mx-auto h-[33rem] w-full max-w-[34rem] sm:h-[36rem]" delay={150}>
              <PhoneMockup t={t} lng={lng} />
              <FloatingCards t={t} lng={lng} />
            </Reveal>
          </div>
        </section>

        {/* ------------------------------------------------------------ wallets strip */}
        <section className="border-y border-border/50 bg-card/40 py-8" aria-label={t("strip.title")}>
          <p className="mb-5 text-center text-sm font-medium text-muted-foreground">{t("strip.title")}</p>
          <div className="marquee relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
            <div className="marquee-track gap-4">
              {[0, 1].map((copy) => (
                <div key={copy} className="flex gap-4 pe-4" aria-hidden={copy === 1}>
                  <WalletChip name={t("mock.wallets.bkash")} color={WALLET_COLORS.bkash} />
                  <WalletChip name={t("mock.wallets.nagad")} color={WALLET_COLORS.nagad} />
                  <WalletChip name={t("mock.wallets.rocket")} color={WALLET_COLORS.rocket} />
                  <WalletChip name="Upay" color={WALLET_COLORS.upay} />
                  <WalletChip name={t("strip.bank")} color="#0e7490" />
                  <WalletChip name={t("mock.wallets.cash")} color="#059669" />
                  <WalletChip name={t("strip.savings")} color="#b45309" />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ features */}
        <section id="features" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
          <Reveal className="mx-auto max-w-2xl space-y-3 text-center">
            <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">{t("features.title")}</h2>
            <p className="text-muted-foreground sm:text-lg">{t("features.subtitle")}</p>
          </Reveal>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f, i) => (
              <Reveal as="li" key={f.key} delay={(i % 4) * 90}>
                <div className="card-lift glass group h-full rounded-3xl p-6">
                  <span className="icon-chip-solid size-12 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" style={c(f.hue)}>
                    <f.icon className="size-6" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-lg font-semibold">{t(`features.items.${f.key}.title`)}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t(`features.items.${f.key}.body`)}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </section>

        {/* ------------------------------------------------------------ spotlights */}
        <section className="mx-auto max-w-7xl space-y-24 px-4 pb-24 sm:px-6 lg:space-y-32">
          <Spotlight kicker={t("budgets.kicker")} hue={HUES[1]} icon={PiggyBankIcon} title={t("budgets.title")} body={t("budgets.body")} points={t("budgets.points", { returnObjects: true }) as string[]}>
            <BudgetsMock t={t} lng={lng} />
          </Spotlight>
          <div id="ai" className="scroll-mt-24">
            <Spotlight flip kicker={t("ai.kicker")} hue={HUES[4]} icon={SparklesIcon} title={t("ai.title")} body={t("ai.body")} points={t("ai.points", { returnObjects: true }) as string[]}>
              <AiMock t={t} lng={lng} />
            </Spotlight>
          </div>
          <Spotlight kicker={t("reports.kicker")} hue={HUES[2]} icon={FileBarChart2Icon} title={t("reports.title")} body={t("reports.body")} points={[]}>
            <ReportsMock t={t} lng={lng} />
          </Spotlight>
        </section>

        {/* ------------------------------------------------------------ how it works */}
        <section className="relative isolate overflow-hidden py-20 lg:py-28">
          <div className="mesh absolute inset-0 -z-10 opacity-70" aria-hidden="true" />
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <Reveal className="text-center">
              <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">{t("how.title")}</h2>
            </Reveal>
            <ol className="relative mt-14 grid gap-6 md:grid-cols-3">
              <div className="absolute inset-x-[16%] top-8 hidden h-0.5 bg-gradient-to-r from-[var(--hue-emerald)] via-[var(--hue-sky)] to-[var(--hue-violet)] opacity-50 md:block" aria-hidden="true" />
              {(["one", "two", "three"] as const).map((k, i) => (
                <Reveal as="li" key={k} delay={i * 130} className="relative text-center">
                  <span className="icon-chip-solid mx-auto size-16 !rounded-full text-2xl font-bold ring-8 ring-background" style={c(HUES[[0, 2, 4][i]])}>
                    {new Intl.NumberFormat(lng === "bn" ? "bn-BD" : "en").format(i + 1)}
                  </span>
                  <h3 className="mt-5 text-lg font-semibold">{t(`how.steps.${k}.title`)}</h3>
                  <p className="mx-auto mt-1.5 max-w-xs text-sm text-muted-foreground">{t(`how.steps.${k}.body`)}</p>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* ------------------------------------------------------------ language band */}
        <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <Reveal className="mesh-dark relative overflow-hidden rounded-[2rem] px-6 py-12 text-center sm:px-12 sm:py-16">
            <div className="blob -start-10 -top-10 size-56 bg-[var(--hue-gold)]" aria-hidden="true" />
            <div className="relative space-y-4">
              <span className="icon-chip-solid mx-auto size-14" style={c(HUES[1])}>
                <LanguagesIcon className="size-7" aria-hidden="true" />
              </span>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("bn.title")}</h2>
              <p className="mx-auto max-w-lg text-white/75">{t("bn.body")}</p>
              <p className="gradient-text pt-2 text-5xl font-bold tracking-tight sm:text-6xl" lang="bn">
                {t("bn.sample")}
              </p>
            </div>
          </Reveal>
        </section>

        {/* ------------------------------------------------------------ security */}
        <section id="security" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
          <div className="grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">
            <Reveal className="space-y-5 text-center lg:text-start">
              <div className="relative mx-auto grid size-28 place-items-center lg:mx-0">
                <span className="absolute inset-0 rounded-full" style={{ animation: "ring-pulse 2.4s ease-out infinite", ["--pulse" as string]: "oklch(0.72 0.17 163 / 0.4)" }} aria-hidden="true" />
                <span className="icon-chip-solid size-24 !rounded-[1.75rem]" style={c(HUES[0])}>
                  <ShieldCheckIcon className="size-12" aria-hidden="true" />
                </span>
              </div>
              <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">{t("security.title")}</h2>
              <p className="text-muted-foreground sm:text-lg">{t("security.body")}</p>
            </Reveal>
            <ul className="grid gap-4 sm:grid-cols-2">
              {SECURITY.map((s, i) => (
                <Reveal as="li" key={s.key} delay={(i % 2) * 100 + Math.floor(i / 2) * 80}>
                  <div className="card-lift glass flex h-full gap-4 rounded-2xl p-5">
                    <span className="icon-chip size-11" style={c(s.hue)}>
                      <s.icon className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-semibold">{t(`security.items.${s.key}.title`)}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{t(`security.items.${s.key}.body`)}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------------------ faq */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 pb-20 sm:px-6 lg:pb-28">
          <Reveal className="mb-10 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("faq.title")}</h2>
          </Reveal>
          <div className="space-y-3">
            {(["bank", "wallets", "ai", "export", "delete"] as const).map((k, i) => (
              <Reveal key={k} delay={i * 60}>
                <details className="glass group rounded-2xl px-5 py-4 open:shadow-lg">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                    {t(`faq.items.${k}.q`)}
                    <ChevronDownIcon className="size-5 shrink-0 text-muted-foreground transition-transform duration-300 group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="pt-3 text-sm leading-relaxed text-muted-foreground">{t(`faq.items.${k}.a`)}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------ final CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
          <Reveal className="relative isolate overflow-hidden rounded-[2rem] px-6 py-16 text-center text-white sm:px-12" >
            <div className="absolute inset-0 -z-10 bg-gradient-to-br from-[oklch(0.5_0.14_165)] via-[oklch(0.45_0.14_215)] to-[oklch(0.42_0.17_290)]" aria-hidden="true" />
            <div className="blob -end-10 -top-16 -z-10 size-64 bg-[var(--hue-gold)]" aria-hidden="true" />
            <div className="blob -bottom-20 -start-10 -z-10 size-64 bg-[var(--hue-rose)]" style={{ animationDelay: "-8s" }} aria-hidden="true" />
            <div className="relative space-y-5">
              <h2 className="mx-auto max-w-2xl text-balance text-3xl font-bold tracking-tight sm:text-5xl">{t("cta.title")}</h2>
              <p className="mx-auto max-w-lg text-white/80 sm:text-lg">{t("cta.body")}</p>
              <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
                <Link href="/signup" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-base font-semibold text-[oklch(0.3_0.08_200)] shadow-xl transition hover:-translate-y-0.5 hover:shadow-2xl">
                  {t("cta.button")}
                  <ArrowRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
                </Link>
                <Link href="/login" className="inline-flex h-12 items-center justify-center rounded-xl border border-white/30 px-6 text-base font-medium hover:bg-white/10">
                  {t("cta.secondary")}
                </Link>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      {/* ------------------------------------------------------------ footer */}
      <footer className="border-t border-border/60">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <LogoMark showName={false} className="[&>span]:size-7 [&>span]:text-sm" />
            <p>{t("footer.tagline")}</p>
          </div>
          <nav className="flex items-center gap-5" aria-label="Legal">
            <Link href="/terms" className="hover:text-foreground">
              {t("footer.terms")}
            </Link>
            <Link href="/privacy" className="hover:text-foreground">
              {t("footer.privacy")}
            </Link>
            <span>{t("footer.rights", { year })}</span>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function Spotlight({
  kicker,
  title,
  body,
  points,
  hue,
  icon: Icon,
  flip,
  children,
}: {
  kicker: string;
  title: string;
  body: string;
  points: string[];
  hue: string;
  icon: LucideIcon;
  flip?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <Reveal className={cn("space-y-5", flip && "lg:order-2")}>
        <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold" style={{ color: hue, background: `color-mix(in oklch, ${hue} 15%, transparent)` }}>
          <Icon className="size-4" aria-hidden="true" />
          {kicker}
        </span>
        <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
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
      <Reveal delay={120}>{children}</Reveal>
    </div>
  );
}
