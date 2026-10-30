import Link from "next/link";
import { ArrowRightIcon, CheckIcon, LandmarkIcon, PlusIcon, ShieldCheckIcon, SparklesIcon, WalletIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { BRANDS as BRAND_INFO, BrandLogo } from "@/components/brand-logo";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { CountUp } from "./count-up";
import { BRANDS, FEATURES, ProductPreview, SECURITY, SectionHead, STATS } from "./landing-page";
import { LandingEffects } from "./landing-effects";
import { AiMock, BudgetsMock, ReportsMock } from "./mockups";
import { PublicFooter, PublicHeader } from "./public-chrome";
import { Reveal } from "./reveal";

/* ======================================================================================================== B: Midnight
 * Dark premium: the whole page in ink, one emerald light behind a large, centred product shot, crisp hairlines. */
export async function LandingMidnight() {
  const { t, lng } = await getT("landing");
  return (
    // `dark` scopes the dark tokens to this page only, whatever theme the visitor picked.
    <div className="dark relative overflow-x-clip bg-[oklch(0.13_0.03_258)] text-foreground">
      <LandingEffects />
      <PublicHeader />
      <main>
        <section className="relative isolate overflow-hidden">
          <div className="absolute inset-x-0 top-[22rem] -z-10 mx-auto h-[36rem] max-w-4xl rounded-full bg-[oklch(0.7_0.16_163/0.22)] blur-[120px]" aria-hidden="true" />
          <div className="grid-dots absolute inset-0 -z-10 opacity-25 [mask-image:radial-gradient(60%_50%_at_50%_0%,black,transparent)]" aria-hidden="true" />
          <div className="mx-auto max-w-4xl px-4 pt-16 text-center sm:px-6 lg:pt-24">
            <span className="rise inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-white/70 sm:text-sm">
              <SparklesIcon className="size-3.5 text-primary" aria-hidden="true" />
              {t("hero.badge")}
            </span>
            <h1 className="rise font-display mt-6 text-balance text-[2.7rem]/[1.04] font-bold tracking-tight text-white sm:text-7xl/[1.02]" style={{ ["--d" as string]: "80ms" }}>
              {t("hero.title1")} <span className="text-primary">{t("hero.title2")}</span>
            </h1>
            <p className="rise mx-auto mt-6 max-w-2xl text-pretty text-white/60 sm:text-lg" style={{ ["--d" as string]: "160ms" }}>
              {t("hero.sub")}
            </p>
            <div className="rise mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row" style={{ ["--d" as string]: "240ms" }}>
              <Link href="/signup" className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-7 font-semibold text-primary-foreground shadow-[0_0_40px_-8px_var(--primary)] transition hover:brightness-110 sm:w-auto">
                {t("hero.ctaPrimary")}
                <ArrowRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
              </Link>
              <Link href="/login" className="inline-flex h-12 w-full items-center justify-center rounded-full border border-white/15 px-7 font-medium text-white transition hover:bg-white/5 sm:w-auto">
                {t("hero.ctaSecondary")}
              </Link>
            </div>
          </div>
          <Reveal delay={200} className="mx-auto mt-16 max-w-5xl px-4 pb-24 sm:px-6">
            <div data-tilt className="rounded-[1.4rem] bg-gradient-to-b from-white/15 to-white/0 p-px">
              <ProductPreview t={t} lng={lng} />
            </div>
          </Reveal>
        </section>

        <section className="border-y border-white/10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-4 px-4 py-8 sm:px-6">
            {BRANDS.map((b) => (
              <span key={b} className="flex items-center gap-2.5 text-sm font-semibold text-white/80">
                <BrandLogo brand={b} alt="" className="size-8 !rounded-lg" />
                {BRAND_INFO[b].name}
              </span>
            ))}
            <span className="flex items-center gap-2.5 text-sm font-semibold text-white/80">
              <LandmarkIcon className="size-5 text-white/50" aria-hidden="true" />
              {t("strip.bank")}
            </span>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24 sm:px-6">
          <SectionHead kicker={t("features.kicker")} title={t("features.title")} lead={t("features.subtitle")} center />
          <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f, i) => (
              <Reveal as="li" key={f.key} delay={(i % 4) * 70}>
                <article className="bento relative h-full overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-6" style={{ ["--c" as string]: "var(--primary)" }}>
                  <f.icon className="relative size-6 text-primary" aria-hidden="true" />
                  <h3 className="relative mt-4 font-semibold text-white">{t(`features.items.${f.key}.title`)}</h3>
                  <p className="relative mt-1.5 text-sm leading-relaxed text-white/55">{t(`features.items.${f.key}.body`)}</p>
                </article>
              </Reveal>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-6xl space-y-24 px-4 pb-24 sm:px-6">
          {[
            { k: "budgets", mock: <BudgetsMock t={t} lng={lng} />, points: t("budgets.points", { returnObjects: true }) as string[] },
            { k: "ai", mock: <AiMock t={t} lng={lng} />, points: t("ai.points", { returnObjects: true }) as string[] },
            { k: "reports", mock: <ReportsMock t={t} lng={lng} />, points: [] as string[] },
          ].map((s, i) => (
            <div key={s.k} id={s.k === "ai" ? "ai" : undefined} className="grid scroll-mt-24 items-center gap-10 lg:grid-cols-2 lg:gap-16">
              <Reveal className={cn("space-y-4", i % 2 === 1 && "lg:order-2")}>
                <p className="text-sm font-semibold text-primary">{t(`${s.k}.kicker`)}</p>
                <h2 className="font-display text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl">{t(`${s.k}.title`)}</h2>
                <p className="text-white/60 sm:text-lg">{t(`${s.k}.body`)}</p>
                {s.points.length > 0 && (
                  <ul className="space-y-2.5 pt-2">
                    {s.points.map((p) => (
                      <li key={p} className="flex items-start gap-3 text-white/80">
                        <CheckIcon className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                        {p}
                      </li>
                    ))}
                  </ul>
                )}
              </Reveal>
              <Reveal delay={120}>
                <div className="rounded-2xl border border-white/10 bg-card p-5 sm:p-6">{s.mock}</div>
              </Reveal>
            </div>
          ))}
        </section>

        <section id="security" className="scroll-mt-16 border-t border-white/10">
          <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
            <SectionHead kicker={t("security.kicker")} title={t("security.title")} lead={t("security.body")} center />
            <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
              {SECURITY.map((s) => (
                <li key={s.key} className="bg-[oklch(0.13_0.03_258)] p-6">
                  <s.icon className="size-5 text-primary" aria-hidden="true" />
                  <h3 className="mt-4 font-semibold text-white">{t(`security.items.${s.key}.title`)}</h3>
                  <p className="mt-1 text-sm text-white/55">{t(`security.items.${s.key}.body`)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 pb-24 text-center sm:px-6">
          <h2 className="font-display text-balance text-4xl font-bold tracking-tight text-white sm:text-5xl">{t("cta.title")}</h2>
          <p className="mx-auto mt-4 max-w-lg text-white/60 sm:text-lg">{t("cta.body")}</p>
          <Link href="/signup" className="mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-8 font-semibold text-primary-foreground shadow-[0_0_40px_-8px_var(--primary)] transition hover:brightness-110">
            {t("cta.button")}
            <ArrowRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </section>
      </main>
      <PublicFooter className="border-white/10" />
    </div>
  );
}

/* ======================================================================================================== C: Bazaar
 * Warm and local: off-white paper, big type, real wallet cards up front, features as a bento of colour tiles. */
export async function LandingBazaar() {
  const { t, lng } = await getT("landing");
  const cards = [
    { b: "bkash" as const, amount: 38200 },
    { b: "nagad" as const, amount: 21450 },
    { b: "rocket" as const, amount: 9800 },
    { b: "upay" as const, amount: 4300 },
  ];
  const tiles = ["bg-[#fef3c7] text-[#78350f]", "bg-[#dcfce7] text-[#14532d]", "bg-[#e0f2fe] text-[#0c4a6e]", "bg-[#fce7f3] text-[#831843]"];

  return (
    <div className="relative overflow-x-clip bg-[#fbf8f2] text-[#1c1917] dark:bg-background dark:text-foreground">
      <LandingEffects />
      <PublicHeader />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:pt-16">
          <div className="space-y-7">
            <p className="rise text-sm font-semibold uppercase tracking-[0.18em] text-primary">{t("hero.badge")}</p>
            <h1 className="rise font-display text-balance text-5xl/[0.98] font-extrabold tracking-tight sm:text-7xl/[0.95]" style={{ ["--d" as string]: "80ms" }}>
              {t("hero.title1")}
              <br />
              <span className="relative inline-block">
                {t("hero.title2")}
                <span className="absolute inset-x-0 bottom-1 -z-10 h-4 rounded-full bg-[#fde68a] dark:bg-primary/30" aria-hidden="true" />
              </span>
            </h1>
            <p className="rise max-w-xl text-lg text-[#57534e] dark:text-muted-foreground" style={{ ["--d" as string]: "160ms" }}>
              {t("hero.sub")}
            </p>
            <div className="rise flex flex-col gap-3 sm:flex-row" style={{ ["--d" as string]: "240ms" }}>
              <Link href="/signup" className="inline-flex h-13 items-center justify-center gap-2 rounded-2xl bg-[#1c1917] px-7 text-base font-semibold text-white transition hover:bg-black dark:bg-primary dark:text-primary-foreground">
                {t("hero.ctaPrimary")}
                <ArrowRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
              </Link>
              <Link href="/login" className="inline-flex h-13 items-center justify-center rounded-2xl border-2 border-[#1c1917]/10 px-7 text-base font-semibold transition hover:bg-black/5 dark:border-border">
                {t("hero.ctaSecondary")}
              </Link>
            </div>
            <p className="flex items-center gap-2 text-sm text-[#57534e] dark:text-muted-foreground">
              <ShieldCheckIcon className="size-4 text-primary" aria-hidden="true" />
              {t("hero.note")}
            </p>
          </div>

          {/* A fanned stack of the user's own wallet cards. */}
          <Reveal delay={150} className="relative mx-auto h-[24rem] w-full max-w-sm">
            {cards.map((c, i) => (
              <div
                key={c.b}
                className="float absolute inset-x-0 mx-auto aspect-[1.586] w-full max-w-[19rem] rounded-[1.4rem] p-5 text-white shadow-[0_24px_50px_-24px_rgb(0_0_0/0.45)]"
                style={{
                  top: `${i * 4.2}rem`,
                  transform: `rotate(${[-6, 3, -2, 5][i]}deg)`,
                  zIndex: i,
                  background: `linear-gradient(145deg, ${BRAND_INFO[c.b].color}, color-mix(in oklch, ${BRAND_INFO[c.b].color} 60%, black))`,
                  ["--r" as string]: `${[-6, 3, -2, 5][i]}deg`,
                  ["--t" as string]: `${7 + i}s`,
                  ["--d" as string]: `${-i}s`,
                }}
              >
                <div className="flex items-center gap-2.5">
                  <BrandLogo brand={c.b} alt="" className="size-9 ring-white/40" />
                  <span className="font-semibold">{BRAND_INFO[c.b].name}</span>
                </div>
                <p className="num absolute bottom-5 start-5 text-2xl font-semibold">{formatMoney(c.amount, lng)}</p>
              </div>
            ))}
          </Reveal>
        </section>

        <section className="bg-[#1c1917] text-white dark:bg-card">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 md:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.key}>
                <dd className="num font-display text-4xl font-extrabold text-[#fde68a] dark:text-primary">
                  <CountUp value={s.value} locale={lng} />
                </dd>
                <dt className="mt-1 text-sm text-white/65">{t(`stats.${s.key}`)}</dt>
              </div>
            ))}
          </dl>
        </section>

        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24 sm:px-6">
          <SectionHead kicker={t("features.kicker")} title={t("features.title")} lead={t("features.subtitle")} />
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f, i) => (
              <Reveal as="li" key={f.key} delay={(i % 4) * 70} className={cn(i === 0 && "sm:col-span-2 sm:row-span-2")}>
                <article className={cn("flex h-full flex-col rounded-3xl p-6 dark:bg-card dark:text-foreground", tiles[i % tiles.length], i === 0 && "justify-between p-8")}>
                  <f.icon className={cn("size-7", i === 0 && "size-10")} aria-hidden="true" />
                  <div className={cn("mt-6", i === 0 && "mt-10")}>
                    <h3 className={cn("font-display text-lg font-bold", i === 0 && "text-3xl")}>{t(`features.items.${f.key}.title`)}</h3>
                    <p className={cn("mt-1.5 text-sm leading-relaxed opacity-80", i === 0 && "text-base")}>{t(`features.items.${f.key}.body`)}</p>
                  </div>
                  {i === 0 && (
                    <div className="mt-8 flex flex-wrap gap-2">
                      {BRANDS.map((b) => (
                        <span key={b} className="inline-flex items-center gap-2 rounded-full bg-white/70 py-1 pe-3 ps-1 text-sm font-semibold dark:bg-muted">
                          <BrandLogo brand={b} alt="" className="size-7 !rounded-full" />
                          {BRAND_INFO[b].name}
                        </span>
                      ))}
                      <span className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-sm font-semibold dark:bg-muted">
                        <WalletIcon className="size-4" aria-hidden="true" />
                        {t("mock.wallets.cash")}
                      </span>
                    </div>
                  )}
                </article>
              </Reveal>
            ))}
          </ul>
        </section>

        <section id="ai" className="scroll-mt-20 bg-white dark:bg-muted/30">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-24 sm:px-6 lg:grid-cols-2">
            <div className="space-y-4">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">{t("ai.kicker")}</p>
              <h2 className="font-display text-balance text-4xl font-extrabold tracking-tight sm:text-5xl">{t("ai.title")}</h2>
              <p className="text-lg text-[#57534e] dark:text-muted-foreground">{t("ai.body")}</p>
            </div>
            <div className="rounded-3xl bg-[#fbf8f2] p-6 dark:bg-card">
              <AiMock t={t} lng={lng} />
            </div>
          </div>
        </section>

        <section id="security" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24 sm:px-6">
          <SectionHead kicker={t("security.kicker")} title={t("security.title")} lead={t("security.body")} />
          <ul className="mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {SECURITY.map((s) => (
              <li key={s.key} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#1c1917] text-[#fde68a] dark:bg-primary/15 dark:text-primary">
                  <s.icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-semibold">{t(`security.items.${s.key}.title`)}</h3>
                  <p className="mt-1 text-sm text-[#57534e] dark:text-muted-foreground">{t(`security.items.${s.key}.body`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 pb-24 sm:px-6">
          <h2 className="font-display text-center text-4xl font-extrabold tracking-tight">{t("faq.title")}</h2>
          <div className="mt-10 space-y-3">
            {(["bank", "wallets", "ai", "export", "delete"] as const).map((k) => (
              <details key={k} className="group rounded-2xl bg-white px-6 py-1 dark:bg-card">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold [&::-webkit-details-marker]:hidden">
                  {t(`faq.items.${k}.q`)}
                  <PlusIcon className="size-5 shrink-0 transition-transform group-open:rotate-45" aria-hidden="true" />
                </summary>
                <p className="pb-5 text-[#57534e] dark:text-muted-foreground">{t(`faq.items.${k}.a`)}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="px-4 pb-24 sm:px-6">
          <div className="mx-auto max-w-6xl rounded-[2rem] bg-[#fde68a] px-6 py-14 text-center text-[#1c1917] sm:py-20">
            <h2 className="font-display mx-auto max-w-2xl text-balance text-4xl font-extrabold tracking-tight sm:text-5xl">{t("cta.title")}</h2>
            <p className="mx-auto mt-4 max-w-lg text-lg opacity-75">{t("cta.body")}</p>
            <Link href="/signup" className="mt-8 inline-flex h-13 items-center justify-center gap-2 rounded-2xl bg-[#1c1917] px-8 text-base font-semibold text-white transition hover:bg-black">
              {t("cta.button")}
              <ArrowRightIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
