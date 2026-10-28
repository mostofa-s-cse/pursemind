# Hisabai (হিসাবাই)

Personal finance & wallet manager for Bangladesh. Next.js 16 (App Router) + Supabase (Postgres, Auth, Storage) + Claude. English and Bangla, light and dark, mobile-first. Default currency ৳ BDT.

## Run locally

Requires Node 22, pnpm, Docker and the Supabase CLI.

```bash
pnpm install
supabase start                      # local Postgres + Auth + Storage; applies supabase/migrations
supabase status -o env              # copy API_URL and PUBLISHABLE_KEY
cp .env.example .env.local          # fill NEXT_PUBLIC_SUPABASE_URL / _PUBLISHABLE_KEY
pnpm dev                            # http://localhost:3000
```

Optional: set `ANTHROPIC_API_KEY` in `.env.local` to switch on the AI assistant and receipt scanner (`ANTHROPIC_MODEL` defaults to `claude-opus-5-5`). The key is only read in server code.

Useful scripts: `pnpm lint`, `pnpm build`, `node scripts/check-i18n.mjs` (fails if any translation key is missing in en or bn).

## Architecture

```
src/
  app/(auth)/        login, signup            app/(app)/   every signed-in page
  app/api/           export, backup, restore, ai/{insights,chat,receipt}
  features/<name>/   schemas.ts (zod, shared client+server) · actions.ts (server actions) · UI
  lib/data/          server-only read queries (one file per domain)
  lib/ai/            Claude helper, grounded context builder, guards
  lib/supabase/      browser / server / proxy clients
  i18n/locales/      en + bn JSON per namespace
supabase/migrations/ schema, RLS, triggers, RPCs (the source of truth for money rules)
design-system/       generated UI/UX guidance (MASTER.md)
```

Reads happen in Server Components via `lib/data`. Writes are server actions that re-validate with the same zod schema, then call Supabase. Anything that must be atomic is a Postgres function.

## Money rules (enforced in the database)

- Amounts are `numeric(18,2)`; TypeScript sums use integer paisa. Never floats.
- `accounts.current_balance` is maintained by a trigger on `transactions`: `opening_balance + Σ signed_amount`. It cannot be edited directly.
- A transfer (`create_transfer`) writes both legs and the optional fee in one transaction. Legs are type `transfer` and are excluded from income and expense; only the fee is an expense.
- Savings-goal contributions are earmarks. They never change account balances or expense totals, so nothing is double counted.
- Debt repayments that touch an account are `adjustment` rows, not income or expense.
- Row Level Security on every table, plus composite foreign keys `(account_id, user_id)` so a row can never point at another user's account.

## Security

Supabase Auth (cookie sessions via `@supabase/ssr`); `proxy.ts` gates every route and `getUser()` revalidates the token. Only `authenticated` has table privileges (never `anon`). Server-side zod validation on every action. DB-backed rate limits (`check_rate_limit`) on AI, export and restore endpoints. Only the last 4 digits of an account number are stored. The AI key never reaches the browser.

## Deploy

1. Create a Supabase project, then `supabase link --project-ref <ref>` and `supabase db push`.
2. In Supabase Auth settings set the site URL and add `<your-domain>/auth/callback` as a redirect. Decide whether email confirmation is required (it is off locally).
3. Deploy to Vercel (or any Node host) with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`.

## Known limitations

- PDF export uses English labels and ASCII digits (the PDF library can't shape Bangla). CSV and Excel exports are UTF-8 and keep Bangla text.
- The net-worth trend uses month-end balances of accounts that are active today; debts are included only in the current figure.
- Multi-currency: accounts store a currency code, but there is no FX conversion yet; totals assume BDT.
- Receipt images are not part of backups; backups cover all database records.
- No automated test suite yet. Behaviour was verified manually and against a throwaway Postgres (balances, transfers, RLS isolation, restore round trip).
