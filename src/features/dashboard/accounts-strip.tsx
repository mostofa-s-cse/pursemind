import Link from "next/link";
import { BRANDS, BrandLogo, isBrand } from "@/components/brand-logo";
import { Icon } from "@/components/icon";
import { PrivateAmount } from "@/components/shared/private-amount";
import { getT } from "@/i18n/server";
import { formatMoney } from "@/lib/money";
import type { Account } from "@/types/domain";

/** The small gold EMV chip on bank and savings cards. */
function Chip() {
  return (
    <svg viewBox="0 0 40 30" className="h-6 w-8 drop-shadow-sm" aria-hidden="true">
      <defs>
        <linearGradient id="strip-chip" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e3a1" />
          <stop offset="0.5" stopColor="#d8b45a" />
          <stop offset="1" stopColor="#b88a2e" />
        </linearGradient>
      </defs>
      <rect x="0.5" y="0.5" width="39" height="29" rx="6" fill="url(#strip-chip)" />
    </svg>
  );
}

/**
 * "Your accounts": a row of colourful cards you swipe sideways. Each card has its account's colour (wallets use their brand colour),
 * the name, the balance in the display font and the last four digits, like a real card.
 */
export async function AccountsStrip({ accounts }: { accounts: Account[] }) {
  const { t, lng } = await getT("finance");
  const active = accounts.filter((a) => a.is_active);
  if (active.length === 0) return null;

  return (
    <section aria-labelledby="accounts-strip-title" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="accounts-strip-title" className="font-display text-lg font-bold">
          {t("dashboard.yourAccounts")}
        </h2>
        <Link href="/accounts" className="text-sm font-semibold text-primary hover:underline">
          {t("dashboard.seeAll")}
        </Link>
      </div>
      <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3.5 overflow-x-auto px-4 pb-6 -mb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0">
        {active.map((a) => {
          const brand = isBrand(a.provider) ? a.provider : null;
          const base = brand ? BRANDS[brand].color : a.color;
          const hasChip = a.type === "bank" || a.type === "savings";
          return (
            <li key={a.id} className="snap-start">
              <Link
                href={`/accounts/${a.id}`}
                aria-label={a.name}
                className="press relative isolate flex h-[10.75rem] w-[17rem] flex-col justify-between overflow-hidden rounded-[1.6rem] p-5 text-white shadow-[0_12px_22px_-16px_var(--c)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-[19rem]"
                style={
                  {
                    "--c": base,
                    background: `radial-gradient(110% 90% at 100% 0%, color-mix(in oklch, ${base} 72%, white 14%) 0%, transparent 58%), linear-gradient(150deg, color-mix(in oklch, ${base} 88%, white 4%) 0%, color-mix(in oklch, ${base} 52%, black) 100%)`,
                  } as React.CSSProperties
                }
              >
                <span className="pointer-events-none absolute -end-14 -top-16 -z-10 size-44 rounded-full bg-white/10" aria-hidden="true" />
                <span className="pointer-events-none absolute -bottom-20 -start-10 -z-10 size-44 rounded-full bg-black/10" aria-hidden="true" />
                <span className="pointer-events-none absolute -end-2 bottom-4 -z-10 size-28 rounded-full bg-white/8" aria-hidden="true" />

                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 truncate font-display text-base font-semibold">{a.name}</p>
                  {brand ? (
                    <BrandLogo brand={brand} alt="" className="size-8 ring-white/40" />
                  ) : hasChip ? (
                    <Chip />
                  ) : (
                    <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/20 ring-1 ring-white/25">
                      <Icon name={a.icon} className="size-4" />
                    </span>
                  )}
                </div>
                <div>
                  <p className="num font-display text-[1.7rem] font-extrabold leading-none tracking-tight">
                    <PrivateAmount>{formatMoney(a.current_balance, lng)}</PrivateAmount>
                  </p>
                  <p className="num mt-2.5 text-sm tracking-widest text-white/75">
                    {a.account_last4 ? `•••• ${a.account_last4}` : t(`accounts.types.${a.type}`)}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
