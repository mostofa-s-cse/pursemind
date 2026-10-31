import Link from "next/link";
import { getT } from "@/i18n/server";
import { BRANDS, BrandLogo, isBrand } from "@/components/brand-logo";
import { Icon } from "@/components/icon";
import { Amount } from "@/components/shared/amount";
import { PrivateAmount } from "@/components/shared/private-amount";
import type { Account } from "@/types/domain";

/** "2704331217111" becomes "2704 3312 1711 1"; short or lettered numbers are left alone. */
const groupDigits = (n: string) => (/^\d{9,}$/.test(n) ? n.replace(/(\d{4})(?=\d)/g, "$1 ") : n);

/** EMV chip, drawn so bank and savings cards read as cards at a glance. */
function Chip() {
  return (
    <svg viewBox="0 0 40 30" className="h-6 w-8 drop-shadow-sm" aria-hidden="true">
      <defs>
        <linearGradient id="chip-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e3a1" />
          <stop offset="0.5" stopColor="#d8b45a" />
          <stop offset="1" stopColor="#b88a2e" />
        </linearGradient>
      </defs>
      <rect x="0.5" y="0.5" width="39" height="29" rx="5" fill="url(#chip-gold)" stroke="#a37a24" strokeOpacity="0.5" />
      <path d="M0 10h12M0 20h12M28 10h12M28 20h12M12 0v30M28 0v30M12 15h16" stroke="#8a6418" strokeOpacity="0.55" strokeWidth="1" fill="none" />
    </svg>
  );
}

export async function AccountCard({
  account,
  income,
  expense,
}: {
  account: Account;
  income: number;
  expense: number;
}) {
  const { t, lng } = await getT("finance");
  const brand = isBrand(account.provider) ? account.provider : null;
  // The bank name replaces the type label, unless it only repeats the account name.
  const kind = (account.bank_name && account.bank_name !== account.name ? account.bank_name : null) || (brand ? t(`accounts.providers.${brand}`) : t(`accounts.types.${account.type}`));
  // Wallets take their brand color; everything else keeps the color the user picked.
  const base = brand ? BRANDS[brand].color : account.color;
  const hasChip = account.type === "bank" || account.type === "savings";

  return (
    <Link
      href={`/accounts/${account.id}`}
      className="group block rounded-[1.4rem] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      aria-label={`${account.name}, ${kind}`}
    >
      <div
        className="@container relative isolate flex aspect-[1.586] flex-col overflow-clip rounded-[1.4rem] p-5 text-white shadow-[0_18px_40px_-22px_var(--card-c)] transition-transform duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_26px_50px_-24px_var(--card-c)] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
        style={
          {
            "--card-c": base,
            background: `radial-gradient(120% 90% at 100% 0%, color-mix(in oklch, ${base} 70%, white 12%) 0%, transparent 55%), linear-gradient(145deg, ${base} 0%, color-mix(in oklch, ${base} 58%, black) 100%)`,
          } as React.CSSProperties
        }
      >
        {/* Fine guilloche-like lines and a soft sheen, the way printed cards have texture. */}
        <svg className="pointer-events-none absolute inset-0 -z-10 size-full opacity-[0.13]" aria-hidden="true">
          <defs>
            <pattern id={`lines-${account.id}`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
              <path d="M0 7h14" stroke="white" strokeWidth="0.6" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#lines-${account.id})`} />
        </svg>
        <span className="pointer-events-none absolute -end-16 -top-16 -z-10 size-48 rounded-full border border-white/15" aria-hidden="true" />
        <span className="pointer-events-none absolute -end-6 -top-24 -z-10 size-48 rounded-full border border-white/10" aria-hidden="true" />
        <span className="pointer-events-none absolute inset-0 -z-10 translate-x-[-120%] bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 group-hover:translate-x-[120%] motion-reduce:hidden" aria-hidden="true" />

        <div className="flex flex-1 flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {brand ? (
                <BrandLogo brand={brand} alt="" className="size-9 ring-white/40" />
              ) : (
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm">
                  <Icon name={account.icon} className="size-[1.1rem]" />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate font-semibold leading-tight">{account.name}</p>
                <p className="truncate text-[0.7rem] text-white/75">{kind}</p>
              </div>
            </div>
            {!account.is_active && (
              <span className="shrink-0 rounded-full bg-black/25 px-2 py-0.5 text-[0.65rem] font-medium">{t("accounts.archived")}</span>
            )}
          </div>

          <div className="mt-auto flex items-end justify-between gap-3">
            <div className="min-w-0">
              {hasChip && (
                <div className="mb-2">
                  <Chip />
                </div>
              )}
              {/* Printed-card style: the account number and holder name, when given. */}
              {account.account_number && <p className="num truncate text-[0.95rem] font-medium tracking-[0.12em] [text-shadow:0_1px_2px_rgb(0_0_0/0.2)]">{groupDigits(account.account_number)}</p>}
              {account.account_holder && <p className="mb-2 truncate text-[0.68rem] uppercase tracking-[0.1em] text-white/80">{account.account_holder}</p>}
              <p className="text-[0.68rem] uppercase tracking-[0.12em] text-white/70">{t("accounts.currentBalance")}</p>
              <p className="text-[clamp(1.05rem,7cqw,1.5rem)] font-semibold leading-tight tracking-tight [text-shadow:0_1px_2px_rgb(0_0_0/0.2)]">
                <PrivateAmount>
                  <Amount value={account.current_balance} locale={lng} currency={account.currency} className="font-semibold" />
                </PrivateAmount>
              </p>
            </div>
            {(account.card_last4 || (!account.account_number && account.account_last4)) && (
              <div className="shrink-0 pb-1 text-end">
                {account.card_type && <p className="text-[0.65rem] font-medium uppercase tracking-[0.14em] text-white/75">{t(`accounts.cardTypes.${account.card_type}`)}</p>}
                <p className="num text-sm font-medium tracking-[0.18em] text-white/85">•••• {account.card_last4 || account.account_last4}</p>
                {account.card_expiry && <p className="num text-[0.65rem] text-white/70">{account.card_expiry}</p>}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 px-1 text-xs">
        <div>
          <p className="text-muted-foreground">{t("accounts.monthIncome")}</p>
          <Amount value={income} locale={lng} tone="income" className="text-sm font-medium" />
        </div>
        <div className="text-end">
          <p className="text-muted-foreground">{t("accounts.monthExpense")}</p>
          <Amount value={expense} locale={lng} tone="expense" className="text-sm font-medium" />
        </div>
      </div>
    </Link>
  );
}
