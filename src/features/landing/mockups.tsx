import type { CSSProperties } from "react";
import { BRANDS, BrandLogo, type BrandKey } from "@/components/brand-logo";
import {
  BellIcon,
  BusIcon,
  CheckIcon,
  ShoppingBasketIcon,
  SparklesIcon,
  TargetIcon,
  TrendingUpIcon,
  WalletIcon,
  WifiIcon,
  BanknoteIcon,
  Wallet2Icon,
  ArrowUpRightIcon,
  ArrowDownLeftIcon,
  RepeatIcon,
} from "lucide-react";
import { formatMoney, formatPercent } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { getT } from "@/i18n/server";
import { CountUp } from "./count-up";
import { Reveal } from "./reveal";
import { LogoIcon } from "@/components/layout/logo";
import { APP_NAME } from "@/lib/brand";

type T = Awaited<ReturnType<typeof getT>>["t"];
type Props = { t: T; lng: string };

const css = (v: Record<string, string | number>) => v as CSSProperties;

/** Brand colors of the wallets people actually use (same values as the in-app account colors). */
export const WALLET_COLORS = { bkash: BRANDS.bkash.color, nagad: BRANDS.nagad.color, rocket: BRANDS.rocket.color, upay: BRANDS.upay.color } as const;

/* ------------------------------------------------------------------ hero phone */

export function PhoneMockup({ t, lng }: Props) {
  // The phone shows the app as it looks now: always the dark dashboard, whatever theme the visitor picked.
  const accounts = [
    { key: "bank", color: "#2b8fd6", amount: 56000, chip: true },
    { key: "bkash", color: WALLET_COLORS.bkash, amount: 38200, brand: "bkash" as const },
    { key: "nagad", color: WALLET_COLORS.nagad, amount: 21450, brand: "nagad" as const },
    { key: "cash", color: "#10b981", amount: 8930 },
  ];
  const quick = [
    { key: "qIncome", icon: ArrowDownLeftIcon, tone: "#3dd6a0", bg: "rgba(61,214,160,0.16)" },
    { key: "qExpense", icon: ArrowUpRightIcon, tone: "#f2748a", bg: "rgba(242,116,138,0.16)" },
    { key: "qTransfer", icon: RepeatIcon, tone: "#7f9bff", bg: "rgba(127,155,255,0.16)" },
  ];
  const rows = [
    { icon: ShoppingBasketIcon, label: t("mock.groceries"), when: t("mock.today"), amount: -1840, c: "#f0a23d" },
    { icon: BanknoteIcon, label: t("mock.salary"), when: t("mock.yesterday"), amount: 45000, c: "#1fb584" },
    { icon: WifiIcon, label: t("mock.internet"), when: t("mock.yesterday"), amount: -1200, c: "#9b6bf0" },
  ];

  return (
    <div className="relative mx-auto w-[17.75rem] sm:w-[19.5rem]">
      <div className="pointer-events-none absolute -inset-10 -z-10 rounded-[4rem] conic-ring opacity-40 blur-3xl spin-slow" aria-hidden="true" />
      <div className="relative rounded-[2.7rem] bg-[#05080f] p-2.5 shadow-[0_40px_90px_-30px_oklch(0.2_0.1_260/0.7)] ring-1 ring-white/15">
        <div className="absolute inset-x-0 top-4 z-10 mx-auto h-5 w-24 rounded-full bg-black" aria-hidden="true" />
        <div className="overflow-hidden rounded-[2.2rem] bg-[#0a1120] text-[#f2f5fa]">
          <div className="space-y-3 px-3.5 pb-4 pt-10">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <LogoIcon className="size-6" />
                {APP_NAME}
              </span>
              <span className="flex items-center gap-2">
                <span className="rounded-full bg-[#e3b964]/20 px-2 py-0.5 text-[0.6rem] font-medium text-[#e3b964]">{t("mock.sample")}</span>
                <span className="grid size-6 place-items-center rounded-lg bg-white/8 ring-1 ring-white/10">
                  <BellIcon className="size-3 text-white/70" aria-hidden="true" />
                </span>
              </span>
            </div>

            {/* balance card: gradient edge, allocation bar, chart with an end dot */}
            <div
              className="relative overflow-hidden rounded-2xl p-3.5"
              style={{
                border: "1.5px solid transparent",
                background:
                  "radial-gradient(70% 120% at 100% 0%, rgba(61,214,160,0.26), transparent 60%) padding-box, radial-gradient(60% 100% at 0% 100%, rgba(227,185,100,0.16), transparent 60%) padding-box, linear-gradient(135deg, #112340, #0a1424) padding-box, linear-gradient(135deg, #3dd6a0, #4b57c8 55%, #e3b964) border-box",
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[0.62rem] text-white/65">{t("mock.total")}</p>
                  <p className="font-display mt-0.5 text-[1.4rem] font-extrabold leading-tight tracking-tight sm:text-[1.55rem]">
                    <CountUp value={124580} locale={lng} prefix="৳" />
                  </p>
                </div>
                <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#3dd6a0]/14 px-2 py-0.5 text-[0.55rem] font-semibold text-[#6fe3b9] ring-1 ring-[#3dd6a0]/30">
                  <TrendingUpIcon className="size-2.5" aria-hidden="true" />
                  {t("mock.growth")}
                </span>
              </div>
              <div className="mt-2.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                <span className="rounded-full" style={{ width: "45%", background: "#5b7fe0" }} />
                <span className="rounded-full" style={{ width: "48%", background: "#d6a84f" }} />
                <span className="rounded-full" style={{ width: "7%", background: "#eef1f8" }} />
              </div>
              <svg viewBox="0 0 200 50" className="mt-2 h-10 w-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient id="spark" x1="0" x2="1">
                    <stop offset="0" stopColor="#3dd6a0" />
                    <stop offset="1" stopColor="#6fe3b9" />
                  </linearGradient>
                  <linearGradient id="sparkfill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#3dd6a0" stopOpacity="0.28" />
                    <stop offset="1" stopColor="#3dd6a0" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d="M0 40 C 20 36, 30 14, 55 22 S 90 44, 115 26 S 160 6, 200 12 L200 50 L0 50 Z" fill="url(#sparkfill)" />
                <path className="draw" pathLength={1} d="M0 40 C 20 36, 30 14, 55 22 S 90 44, 115 26 S 160 6, 200 12" fill="none" stroke="url(#spark)" strokeWidth="2.4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                <circle cx="200" cy="12" r="3.2" fill="#6fe3b9" />
              </svg>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {quick.map((q) => (
                <div key={q.key} className="text-center">
                  <span className="mx-auto grid size-10 place-items-center rounded-2xl ring-1 ring-white/10" style={{ background: q.bg, color: q.tone }}>
                    <q.icon className="size-4" aria-hidden="true" />
                  </span>
                  <p className="mt-1 text-[0.58rem] text-white/70">{t(`mock.${q.key}`)}</p>
                </div>
              ))}
            </div>

            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <p className="font-display text-[0.72rem] font-bold">{t("mock.accountsTitle")}</p>
                <span className="text-[0.58rem] font-semibold text-[#3dd6a0]">{t("mock.seeAll")}</span>
              </div>
              <div className="-me-3.5 flex gap-2 overflow-hidden">
                {accounts.map((a, i) => (
                  <div
                    key={a.key}
                    className="pop relative flex h-[4.6rem] w-[6.6rem] shrink-0 flex-col justify-between overflow-hidden rounded-2xl p-2.5 text-white"
                    style={css({ background: `radial-gradient(110% 90% at 100% 0%, color-mix(in oklch, ${a.color} 70%, white 14%) 0%, transparent 58%), linear-gradient(150deg, ${a.color}, color-mix(in oklch, ${a.color} 52%, black))`, "--d": `${0.5 + i * 0.1}s` })}
                  >
                    <span className="pointer-events-none absolute -end-4 -top-5 size-14 rounded-full bg-white/12" aria-hidden="true" />
                    <div className="flex items-start justify-between gap-1">
                      <p className="truncate text-[0.6rem] font-semibold">{a.key === "bank" ? t("strip.bank") : t(`mock.wallets.${a.key}`)}</p>
                      {"brand" in a && a.brand ? (
                        <BrandLogo brand={a.brand} alt="" className="size-4 !rounded-[28%]" />
                      ) : a.chip ? (
                        <span className="h-3 w-4 rounded-[3px] bg-gradient-to-br from-[#f6e3a1] to-[#b88a2e]" aria-hidden="true" />
                      ) : (
                        <Wallet2Icon className="size-3.5 opacity-90" aria-hidden="true" />
                      )}
                    </div>
                    <p className="num font-display text-[0.78rem] font-extrabold">{formatMoney(a.amount, lng, { compact: true })}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 font-display text-[0.72rem] font-bold">{t("mock.recent")}</p>
              <ul className="space-y-1.5">
                {rows.map((r, i) => (
                  <li key={r.label} className="pop flex items-center gap-2.5 rounded-xl bg-white/[0.05] px-2.5 py-1.5 ring-1 ring-white/8" style={css({ "--d": `${0.9 + i * 0.12}s` })}>
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg text-white" style={{ background: `linear-gradient(145deg, ${r.c}, color-mix(in oklch, ${r.c} 60%, black))` }}>
                      <r.icon className="size-3.5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.68rem] font-medium">{r.label}</span>
                      <span className="block text-[0.56rem] text-white/50">{r.when}</span>
                    </span>
                    <span className={cn("num text-[0.68rem] font-bold", r.amount > 0 ? "text-[#3dd6a0]" : "text-[#f2748a]")}>{formatMoney(r.amount, lng, { sign: true })}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Cards that orbit the phone on wide screens. */
export function FloatingCards({ t, lng }: Props) {
  const r = 26;
  return (
    <>
      <div className="float absolute rounded-2xl border border-white/15 bg-[#0e1a2e]/80 text-white shadow-[0_20px_40px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl -start-2 top-14 hidden w-44 rounded-2xl p-3 sm:block lg:-start-10" style={css({ "--t": "7s", "--r": "-4deg" })}>
        <div className="flex items-center gap-3">
          <svg viewBox="0 0 64 64" className="size-14 -rotate-90" aria-hidden="true">
            <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="7" />
            <circle className="draw" pathLength={1} cx="32" cy="32" r={r} fill="none" stroke="var(--hue-gold)" strokeWidth="7" strokeLinecap="round" style={css({ "--to": 0.28 })} />
          </svg>
          <div>
            <p className="text-[0.62rem] text-white/60">{t("mock.budget")}</p>
            <p className="text-sm font-semibold">{t("mock.budgetUsed")}</p>
          </div>
        </div>
      </div>

      <div className="float absolute rounded-2xl border border-white/15 bg-[#0e1a2e]/80 text-white shadow-[0_20px_40px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl -end-1 top-6 hidden items-center gap-2.5 rounded-2xl p-2.5 pe-4 sm:flex lg:-end-8" style={css({ "--t": "6s", "--d": "-2s", "--r": "3deg" })}>
        <span className="icon-chip-solid size-9" style={css({ "--c": "var(--hue-emerald)" })}>
          <BanknoteIcon className="size-4.5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[0.62rem] text-white/60">{t("mock.income")}</p>
          <p className="num text-sm font-semibold text-[#3dd6a0]">{formatMoney(45000, lng, { sign: true })}</p>
        </div>
      </div>

      <div className="float absolute rounded-2xl border border-white/15 bg-[#0e1a2e]/80 text-white shadow-[0_20px_40px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl -end-4 bottom-32 hidden w-52 rounded-2xl p-3 sm:block lg:-end-14" style={css({ "--t": "8s", "--d": "-1s", "--r": "-2deg" })}>
        <div className="flex items-center gap-2">
          <span className="icon-chip-solid size-8" style={css({ "--c": "var(--hue-violet)" })}>
            <TargetIcon className="size-4" aria-hidden="true" />
          </span>
          <p className="text-xs font-semibold">{t("mock.goal")}</p>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/15">
          <div className="grow h-full w-[72%] rounded-full" style={css({ background: "linear-gradient(90deg, var(--hue-violet), var(--hue-rose))" })} />
        </div>
        <p className="num mt-1.5 text-[0.62rem] text-white/60">
          {formatMoney(18000, lng)} {t("mock.goalOf")} {formatMoney(25000, lng)}
        </p>
      </div>

      <div className="float absolute rounded-2xl border border-white/15 bg-[#0e1a2e]/80 text-white shadow-[0_20px_40px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl -start-3 bottom-14 hidden w-52 items-start gap-2 rounded-2xl p-3 sm:flex lg:-start-12" style={css({ "--t": "9s", "--d": "-3s", "--r": "3deg" })}>
        <span className="icon-chip-solid size-8" style={css({ "--c": "var(--hue-sky)" })}>
          <SparklesIcon className="size-4" aria-hidden="true" />
        </span>
        <p className="text-[0.7rem] leading-snug">{t("mock.ai")}</p>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ section mockups */

export function BudgetsMock({ t }: Props) {
  const bars = [
    { label: t("budgets.food"), pct: 82, state: t("budgets.close"), c: "var(--hue-gold)" },
    { label: t("budgets.transport"), pct: 45, state: t("budgets.onTrack"), c: "var(--hue-emerald)" },
    { label: t("budgets.shopping"), pct: 100, state: t("budgets.over"), c: "var(--hue-rose)" },
  ];
  return (
    <div className="glass space-y-5 rounded-3xl p-6">
      {bars.map((b, i) => (
        <div key={b.label} className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">{b.label}</span>
            <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={css({ color: b.c, background: `color-mix(in oklch, ${b.c} 15%, transparent)` })}>
              {b.state}
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-muted">
            <div className="grow h-full rounded-full" style={css({ width: `${b.pct}%`, background: `linear-gradient(90deg, color-mix(in oklch, ${b.c} 70%, white), ${b.c})`, animationDelay: `${0.3 + i * 0.2}s` })} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AiMock({ t }: Props) {
  return (
    <div className="glass space-y-3.5 rounded-3xl p-5 sm:p-6">
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-ee-md bg-gradient-to-br from-[oklch(0.62_0.15_163)] to-[oklch(0.55_0.15_235)] px-4 py-2.5 text-sm text-white shadow-lg">
          <p className="mb-0.5 text-[0.65rem] font-medium text-white/70">{t("ai.you")}</p>
          {t("ai.q")}
        </div>
      </div>
      <div className="flex items-start gap-2.5">
        <span className="icon-chip-solid mt-1 size-8 !rounded-full" style={css({ "--c": "var(--hue-violet)" })}>
          <SparklesIcon className="size-4" aria-hidden="true" />
        </span>
        <div className="max-w-[88%] space-y-2 rounded-2xl rounded-es-md bg-muted/70 px-4 py-3 text-sm">
          <p className="text-[0.65rem] font-medium text-muted-foreground">{t("ai.bot")}</p>
          <p>{t("ai.a1")}</p>
          <p className="flex gap-2">
            <CheckIcon className="mt-0.5 size-4 shrink-0 text-income" aria-hidden="true" />
            <span>{t("ai.a2")}</span>
          </p>
          <span className="flex gap-1 pt-1" aria-hidden="true">
            {[0, 0.2, 0.4].map((d) => (
              <i key={d} className="typing-dot size-1.5 rounded-full bg-muted-foreground" style={css({ "--d": `${d}s` })} />
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}

export function ReportsMock({ t, lng }: Props) {
  const segs = [
    { key: "food", v: 38, c: "var(--hue-orange)" },
    { key: "rent", v: 30, c: "var(--hue-violet)" },
    { key: "transport", v: 17, c: "var(--hue-sky)" },
    { key: "bills", v: 15, c: "var(--hue-rose)" },
  ] as const;
  let acc = 0;
  const bars = [38, 52, 44, 68, 57, 80, 72];
  return (
    <div className="glass grid gap-6 rounded-3xl p-6 sm:grid-cols-[auto_1fr] sm:items-center">
      <div className="relative mx-auto size-44">
        <svg viewBox="0 0 120 120" className="pop size-full -rotate-90" aria-hidden="true">
          {segs.map((s) => {
            const dash = (
              <circle key={s.key} cx="60" cy="60" r="46" fill="none" stroke={s.c} strokeWidth="16" pathLength={100} strokeDasharray={`${s.v - 1.5} ${100 - s.v + 1.5}`} strokeDashoffset={-acc} strokeLinecap="round" />
            );
            acc += s.v;
            return dash;
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-[0.65rem] text-muted-foreground">{t("reports.spent")}</p>
            <p className="num text-lg font-semibold">{formatMoney(32600, lng)}</p>
          </div>
        </div>
      </div>
      <div className="space-y-4">
        <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {segs.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <span className="size-2.5 rounded-full" style={{ background: s.c }} />
              <span className="flex-1">{t(`reports.cats.${s.key}`)}</span>
              <span className="num text-muted-foreground">{formatPercent(s.v, lng)}</span>
            </li>
          ))}
        </ul>
        <div className="flex h-20 items-end gap-1.5" aria-hidden="true">
          {bars.map((h, i) => (
            <span key={i} className="grow-y flex-1 rounded-t-md" style={css({ height: `${h}%`, "--d": `${0.3 + i * 0.08}s`, background: "linear-gradient(180deg, var(--hue-emerald), color-mix(in oklch, var(--hue-sky) 70%, transparent))" })} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** A wallet in the logo strip: the provider's real logo when it has one, otherwise a tinted icon. */
export function WalletChip({ name, color, brand }: { name: string; color: string; brand?: BrandKey }) {
  return (
    <span className="inline-flex items-center gap-3 rounded-2xl border bg-card py-2 ps-2 pe-5 text-sm font-semibold shadow-[0_10px_30px_-18px_oklch(0.2_0.05_258/0.5)]">
      {brand ? (
        <BrandLogo brand={brand} alt="" className="size-9" />
      ) : (
        <span className="grid size-9 place-items-center rounded-[24%]" style={css({ background: `color-mix(in oklch, ${color} 14%, transparent)`, color })}>
          <WalletIcon className="size-4" aria-hidden="true" />
        </span>
      )}
      {name}
    </span>
  );
}

export { Reveal };

/* ------------------------------------------------------------------ bento visuals */

/** Small illustration for each feature card. Mostly non-textual so it needs no extra copy. */
export function FeatureVisual({ k, t, lng }: Props & { k: string }) {
  switch (k) {
    case "wallets": {
      const chips = [
        { n: t("mock.wallets.bkash"), b: "bkash", c: WALLET_COLORS.bkash, a: 38200, r: -9 },
        { n: t("mock.wallets.nagad"), b: "nagad", c: WALLET_COLORS.nagad, a: 21450, r: -3 },
        { n: t("mock.wallets.rocket"), b: "rocket", c: WALLET_COLORS.rocket, a: 9800, r: 3 },
        { n: "Upay", b: "upay", c: WALLET_COLORS.upay, a: 4300, r: 9 },
      ] as const;
      return (
        <div className="flex items-end justify-center overflow-hidden pt-4">
          {chips.map((w, i) => (
            <div key={w.n} className="float -ms-3 first:ms-0 w-[4.9rem] shrink-0 rounded-2xl p-2 text-white shadow-xl sm:-ms-6 sm:w-32 sm:p-3" style={css({ "--r": `${w.r}deg`, "--t": `${6 + i}s`, "--d": `${-i}s`, transform: `rotate(${w.r}deg)`, background: `linear-gradient(150deg, ${w.c}, color-mix(in oklch, ${w.c} 55%, black))`, zIndex: i })}>
              <BrandLogo brand={w.b} alt="" className="size-6 sm:size-7" />
              <p className="mt-6 text-xs font-medium opacity-90">{w.n}</p>
              <p className="num text-xs font-semibold sm:text-sm">{formatMoney(w.a, lng, { compact: true })}</p>
            </div>
          ))}
        </div>
      );
    }
    case "transactions":
      return (
        <ul className="space-y-1.5 pt-3">
          {[
            { i: ShoppingBasketIcon, l: t("mock.groceries"), a: -1840, c: "var(--hue-orange)" },
            { i: BanknoteIcon, l: t("mock.salary"), a: 45000, c: "var(--hue-emerald)" },
            { i: BusIcon, l: t("mock.transport"), a: -120, c: "var(--hue-sky)" },
          ].map((r) => (
            <li key={r.l} className="flex items-center gap-2.5 rounded-xl bg-muted/60 px-2.5 py-1.5">
              <span className="icon-chip-solid size-7 !rounded-lg" style={css({ "--c": r.c })}>
                <r.i className="size-3.5" aria-hidden="true" />
              </span>
              <span className="flex-1 truncate text-xs font-medium">{r.l}</span>
              <span className={cn("num text-xs font-semibold", r.a > 0 ? "text-income" : "text-expense")}>{formatMoney(r.a, lng, { sign: true })}</span>
            </li>
          ))}
        </ul>
      );
    case "budgets":
      return (
        <div className="space-y-3 pt-4">
          {[
            { w: 82, c: "var(--hue-gold)" },
            { w: 45, c: "var(--hue-emerald)" },
            { w: 100, c: "var(--hue-rose)" },
          ].map((b, i) => (
            <div key={i} className="h-2.5 overflow-hidden rounded-full bg-muted">
              <div className="grow h-full rounded-full" style={css({ width: `${b.w}%`, background: `linear-gradient(90deg, color-mix(in oklch, ${b.c} 65%, white), ${b.c})`, animationDelay: `${0.3 + i * 0.2}s` })} />
            </div>
          ))}
        </div>
      );
    case "goals":
      return (
        <div className="flex items-center gap-4 pt-3">
          <div className="relative size-20 shrink-0">
            <svg viewBox="0 0 64 64" className="size-full -rotate-90" aria-hidden="true">
              <circle cx="32" cy="32" r="26" fill="none" stroke="color-mix(in oklch, var(--foreground) 10%, transparent)" strokeWidth="7" />
              <circle className="draw" pathLength={1} cx="32" cy="32" r="26" fill="none" stroke="url(#goal-g)" strokeWidth="7" strokeLinecap="round" style={css({ "--to": 0.28 })} />
              <defs>
                <linearGradient id="goal-g" x1="0" x2="1" y1="0" y2="1">
                  <stop offset="0" stopColor="oklch(0.66 0.19 295)" />
                  <stop offset="1" stopColor="oklch(0.69 0.2 12)" />
                </linearGradient>
              </defs>
            </svg>
            <span className="absolute inset-0 grid place-items-center text-sm font-bold">72%</span>
          </div>
          <div className="text-xs">
            <p className="font-semibold">{t("mock.goal")}</p>
            <p className="num mt-0.5 text-muted-foreground">{formatMoney(18000, lng, { compact: true })} / {formatMoney(25000, lng, { compact: true })}</p>
          </div>
        </div>
      );
    case "debts":
      return (
        <ul className="space-y-1.5 pt-3 text-xs">
          <li className="flex items-center gap-2 rounded-xl bg-muted/60 px-2.5 py-2">
            <span className="icon-chip-solid size-6 !rounded-full" style={css({ "--c": "var(--hue-emerald)" })}><ArrowUpRightIcon className="size-3.5" aria-hidden="true" /></span>
            <span className="flex-1 truncate font-medium">{t("vis.lent")}</span>
            <span className="num font-semibold text-income">{formatMoney(5000, lng)}</span>
          </li>
          <li className="flex items-center gap-2 rounded-xl bg-muted/60 px-2.5 py-2">
            <span className="icon-chip-solid size-6 !rounded-full" style={css({ "--c": "var(--hue-rose)" })}><ArrowDownLeftIcon className="size-3.5" aria-hidden="true" /></span>
            <span className="flex-1 truncate font-medium">{t("vis.borrowed")}</span>
            <span className="num font-semibold text-expense">{formatMoney(1500, lng)}</span>
          </li>
        </ul>
      );
    case "recurring":
      return (
        <div className="pt-3">
          <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <span key={i} className={cn("aspect-square rounded-md", i === 0 || i === 7 ? "" : "bg-muted")} style={i === 0 || i === 7 ? css({ background: "linear-gradient(145deg, var(--hue-orange), var(--hue-gold))" }) : undefined} />
            ))}
          </div>
          <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-muted/70 px-2.5 py-1 text-[0.7rem] font-medium">
            <RepeatIcon className="size-3 text-[var(--hue-orange)]" aria-hidden="true" />
            {t("vis.salary1")}
          </p>
        </div>
      );
    case "reports":
      return (
        <div className="flex h-20 items-end gap-1.5 pt-3" aria-hidden="true">
          {[34, 52, 40, 66, 54, 78, 62, 90].map((h, i) => (
            <span key={i} className="grow-y flex-1 rounded-t-md" style={css({ height: `${h}%`, "--d": `${0.3 + i * 0.07}s`, background: "linear-gradient(180deg, var(--hue-sky), color-mix(in oklch, var(--hue-violet) 65%, transparent))" })} />
          ))}
        </div>
      );
    case "transfers":
      return (
        <div className="flex items-center gap-2 pt-4">
          <span className="rounded-xl px-3 py-2 text-xs font-semibold text-white" style={css({ background: `linear-gradient(150deg, ${WALLET_COLORS.bkash}, color-mix(in oklch, ${WALLET_COLORS.bkash} 55%, black))` })}>{t("mock.wallets.bkash")}</span>
          <span className="relative h-0.5 flex-1 overflow-hidden rounded-full bg-muted">
            <span className="grow absolute inset-0 rounded-full" style={css({ background: "linear-gradient(90deg, var(--hue-emerald), var(--hue-sky))" })} />
          </span>
          <span className="rounded-full bg-muted px-2 py-1 text-[0.65rem] font-medium">{t("vis.fee")} {formatMoney(18.5, lng)}</span>
          <span className="relative h-0.5 w-4 overflow-hidden rounded-full bg-muted"><span className="grow absolute inset-0 rounded-full" style={css({ background: "var(--hue-sky)" })} /></span>
          <span className="rounded-xl px-3 py-2 text-xs font-semibold text-white" style={css({ background: "linear-gradient(150deg, #059669, color-mix(in oklch, #059669 55%, black))" })}>{t("mock.wallets.cash")}</span>
        </div>
      );
    default:
      return null;
  }
}
