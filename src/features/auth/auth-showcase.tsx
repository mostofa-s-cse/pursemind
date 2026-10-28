import { BrainCircuitIcon, PiggyBankIcon, SparklesIcon, TargetIcon, TrendingUpIcon, WalletIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { formatMoney } from "@/lib/money";
import { CountUp } from "@/features/landing/count-up";
import { Reveal } from "@/features/landing/reveal";
import { WALLET_COLORS } from "@/features/landing/mockups";

const c = (v: string) => ({ "--c": v }) as React.CSSProperties;

/** Left panel of the sign-in / sign-up pages: brand story with a small animated preview. */
export async function AuthShowcase() {
  const { t } = await getT("auth");
  const { t: tl, lng } = await getT("landing");
  const points = [
    { icon: WalletIcon, hue: "var(--hue-emerald)", text: t("hero.points.wallets") },
    { icon: PiggyBankIcon, hue: "var(--hue-gold)", text: t("hero.points.budgets") },
    { icon: BrainCircuitIcon, hue: "var(--hue-violet)", text: t("hero.points.ai") },
  ];
  const wallets = [
    { k: "bkash", color: WALLET_COLORS.bkash, amount: 38200 },
    { k: "nagad", color: WALLET_COLORS.nagad, amount: 21450 },
    { k: "rocket", color: WALLET_COLORS.rocket, amount: 9800 },
  ] as const;

  return (
    <>
      <div className="blob -start-20 top-1/4 size-72 bg-[var(--hue-emerald)]" aria-hidden="true" />
      <div className="blob -end-24 bottom-10 size-80 bg-[var(--hue-violet)]" style={{ animationDelay: "-7s" }} aria-hidden="true" />
      <div className="blob -end-10 -top-10 size-56 bg-[var(--hue-gold)] opacity-40" style={{ animationDelay: "-3s" }} aria-hidden="true" />

      <div className="relative max-w-lg space-y-8">
        <h2 className="rise text-balance text-4xl/[1.12] font-bold tracking-tight xl:text-[2.8rem]/[1.1]">{t("hero.headline")}</h2>

        <Reveal className="relative">
          <div className="glass-dark float rounded-3xl p-5" style={{ "--t": "9s" } as React.CSSProperties}>
            <p className="text-xs text-white/65">{tl("mock.total")}</p>
            <p className="mt-0.5 text-3xl font-semibold tracking-tight">
              <CountUp value={124580} locale={lng} prefix="৳ " />
            </p>
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/12 px-2 py-0.5 text-xs font-medium text-[var(--hue-emerald)]">
              <TrendingUpIcon className="size-3" aria-hidden="true" />
              {tl("mock.growth")}
            </span>
            <svg viewBox="0 0 240 60" className="mt-3 h-14 w-full" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="auth-spark" x1="0" x2="1">
                  <stop offset="0" stopColor="oklch(0.8 0.17 163)" />
                  <stop offset="0.5" stopColor="oklch(0.78 0.14 235)" />
                  <stop offset="1" stopColor="oklch(0.86 0.14 85)" />
                </linearGradient>
              </defs>
              <path className="draw" pathLength={1} d="M0 46 C 24 42, 36 16, 66 26 S 108 52, 138 30 S 192 8, 240 14" fill="none" stroke="url(#auth-spark)" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {wallets.map((w, i) => (
                <div key={w.k} className="pop rounded-xl p-2.5 text-white" style={{ background: `linear-gradient(150deg, ${w.color}, color-mix(in oklch, ${w.color} 60%, black))`, "--d": `${0.5 + i * 0.12}s` } as React.CSSProperties}>
                  <p className="text-[0.68rem] font-medium opacity-90">{tl(`mock.wallets.${w.k}`)}</p>
                  <p className="num text-sm font-semibold">{formatMoney(w.amount, lng, { compact: true })}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-dark float absolute -end-4 -top-5 hidden items-center gap-2 rounded-2xl px-3 py-2 xl:flex" style={{ "--t": "6s", "--d": "-2s" } as React.CSSProperties}>
            <span className="icon-chip-solid size-8" style={c("var(--hue-violet)")}>
              <TargetIcon className="size-4" aria-hidden="true" />
            </span>
            <span className="text-xs font-semibold">{tl("mock.goal")}</span>
          </div>
          <div className="glass-dark float absolute -bottom-5 -start-4 hidden items-center gap-2 rounded-2xl px-3 py-2 xl:flex" style={{ "--t": "7.5s", "--d": "-4s" } as React.CSSProperties}>
            <span className="icon-chip-solid size-8" style={c("var(--hue-sky)")}>
              <SparklesIcon className="size-4" aria-hidden="true" />
            </span>
            <span className="text-xs font-semibold">{tl("mock.budgetUsed")}</span>
          </div>
        </Reveal>

        <ul className="space-y-3.5 pt-2">
          {points.map(({ icon: Icon, hue, text }, i) => (
            <li key={text} className="rise flex items-center gap-3.5 text-sm text-white/85" style={{ "--d": `${0.2 + i * 0.12}s` } as React.CSSProperties}>
              <span className="icon-chip-solid size-10" style={c(hue)}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
