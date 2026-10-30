import { BanknoteIcon, BrainCircuitIcon, PiggyBankIcon, SparklesIcon, WalletIcon, WifiIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { formatMoney } from "@/lib/money";
import { CountUp } from "@/features/landing/count-up";
import { Reveal } from "@/features/landing/reveal";
import { BrandLogo } from "@/components/brand-logo";
import { LogoIcon } from "@/components/layout/logo";
import { APP_NAME } from "@/lib/brand";

const c = (v: string) => ({ "--c": v }) as React.CSSProperties;

/** Left panel of the sign-in / sign-up pages: a glossy wallet card with a few floating details. */
export async function AuthShowcase() {
  const { t } = await getT("auth");
  const { t: tl, lng } = await getT("landing");
  const points = [
    { icon: WalletIcon, hue: "var(--hue-emerald)", text: t("hero.points.wallets") },
    { icon: PiggyBankIcon, hue: "var(--hue-gold)", text: t("hero.points.budgets") },
    { icon: BrainCircuitIcon, hue: "var(--hue-violet)", text: t("hero.points.ai") },
  ];

  return (
    <>
      <div className="blob aurora-drift -start-20 top-1/4 size-72 bg-[var(--hue-emerald)] opacity-30" aria-hidden="true" />
      <div className="blob -end-24 bottom-10 size-80 bg-[var(--hue-violet)] opacity-30" style={{ animationDelay: "-7s" }} aria-hidden="true" />

      <div className="relative max-w-lg space-y-9">
        <h2 className="rise font-display text-balance text-4xl/[1.1] font-extrabold xl:text-[3rem]/[1.08]">{t("hero.headline")}</h2>

        <Reveal className="relative h-[15.5rem] max-w-md">

          <div className="pay-card float absolute inset-x-0 top-3 h-[14rem] p-6" style={{ "--t": "9s" } as React.CSSProperties}>
            <div className="flex items-start justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-bold tracking-tight">
                <LogoIcon className="size-7" />
                {APP_NAME}
              </span>
              <WifiIcon className="size-6 rotate-90 text-white/70" aria-hidden="true" />
            </div>
            <svg viewBox="0 0 40 30" className="mt-5 h-8 w-11 drop-shadow-sm" aria-hidden="true">
              <defs>
                <linearGradient id="auth-chip" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#f6e3a1" />
                  <stop offset="0.5" stopColor="#d8b45a" />
                  <stop offset="1" stopColor="#b88a2e" />
                </linearGradient>
              </defs>
              <rect x="0.5" y="0.5" width="39" height="29" rx="5" fill="url(#auth-chip)" />
              <path d="M0 10h12M0 20h12M28 10h12M28 20h12M12 0v30M28 0v30M12 15h16" stroke="#8a6418" strokeOpacity="0.55" strokeWidth="1" fill="none" />
            </svg>
            <p className="mt-4 text-xs text-white/65">{tl("mock.total")}</p>
            <p className="num text-3xl font-bold tracking-tight">
              <CountUp value={124580} locale={lng} prefix="৳ " />
            </p>
            <div className="absolute inset-x-6 bottom-5 flex items-end justify-between">
              <span className="text-xs tracking-[0.2em] text-white/70">•••• •••• 4821</span>
              <span className="flex gap-1.5" aria-hidden="true">
                {(["bkash", "nagad", "rocket", "upay"] as const).map((b) => (
                  <BrandLogo key={b} brand={b} alt="" className="size-7 !rounded-lg ring-2 ring-white/80" />
                ))}
              </span>
            </div>
          </div>

          <div className="gborder-dark float absolute -end-8 top-10 hidden items-center gap-2.5 rounded-2xl p-2.5 pe-4 xl:flex" style={{ ...c("var(--hue-emerald)"), "--t": "6s", "--d": "-2s" } as React.CSSProperties}>
            <span className="icon-chip-solid size-9">
              <BanknoteIcon className="size-4" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-[0.65rem] text-white/60">{tl("mock.income")}</span>
              <span className="num block text-sm font-semibold text-[var(--hue-emerald)]">{formatMoney(45000, lng, { sign: true })}</span>
            </span>
          </div>
          <div className="gborder-dark float absolute -bottom-6 -start-5 hidden max-w-[15rem] items-center gap-2.5 rounded-2xl p-2.5 pe-4 xl:flex" style={{ ...c("var(--hue-sky)"), "--t": "7.5s", "--d": "-4s" } as React.CSSProperties}>
            <span className="icon-chip-solid size-9 shrink-0">
              <SparklesIcon className="size-4" aria-hidden="true" />
            </span>
            <span className="text-xs leading-snug">{tl("mock.ai")}</span>
          </div>
        </Reveal>

        <ul className="space-y-3.5 pt-4">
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
