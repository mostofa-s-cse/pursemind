# PurseMind (পার্সমাইন্ড)

*Manage your money with intelligence.*

Personal finance & wallet manager for Bangladesh. Next.js 16 (App Router) + Supabase (Postgres, Auth, Storage) + Google Gemini. English and Bangla, light and dark, mobile-first. Default currency ৳ BDT.

## Run locally

Requires Node 22, pnpm, Docker and the Supabase CLI.

```bash
pnpm install
supabase start                      # local Postgres + Auth + Storage; applies supabase/migrations
supabase status -o env              # copy API_URL and PUBLISHABLE_KEY
cp .env.example .env.local          # fill NEXT_PUBLIC_SUPABASE_URL / _PUBLISHABLE_KEY
pnpm dev                            # http://localhost:3000
```

Background work (notification sync, AI insights, exports, restores, file cleanup) runs in a separate worker: `pnpm worker` (needs `SUPABASE_SERVICE_ROLE_KEY`, kept out of the web app's environment). Recurring transactions are created by a `pg_cron` schedule inside Postgres.

Rate limiting uses Upstash Redis when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set (required in production); locally it falls back to in-process memory. Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` to turn on the bot check (Cloudflare's always-pass test keys are in `.env.example`).

Optional: set `GEMINI_API_KEY` (a Google AI Studio key) in `.env.local` to switch on the AI assistant and receipt scanner (`GEMINI_MODEL` defaults to `gemini-3.1-flash-lite`). The key is only read in server code.

Useful scripts: `pnpm lint`, `pnpm build`, `node scripts/check-i18n.mjs` (fails if any translation key is missing in en or bn). CI (`.github/workflows/ci.yml`) runs lint, typecheck, i18n check, build and a dependency audit on every push and pull request.

Load testing: `supabase/bench/` has a seed (`seed.sql`, ~1M transactions), per-query timings (`queries.sql`), a concurrency script for `pgbench` (`dashboard.pgbench`), a balance-drift check and a cleanup script. Local databases only.

Design docs: `docs/SYSTEM_DESIGN.md` (scale, security, queues, phased plan with status) and `docs/PROJECT_STATUS.md` (handover).

## Architecture

```
src/
  app/(auth)/        login, signup            app/(app)/   every signed-in page
  app/api/           export, backup, restore, ai/{insights,chat,receipt}
  features/<name>/   schemas.ts (zod, shared client+server) · actions.ts (server actions) · UI
  lib/data/          server-only read queries (one file per domain)
  lib/ai/            Gemini helper, grounded context builder, guards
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

Supabase Auth (cookie sessions via `@supabase/ssr`); `proxy.ts` gates every route and `getUser()` revalidates the token. Layered controls: tiered rate limits (global, login per IP and per account, writes, AI, export, restore), Cloudflare Turnstile on login and signup, strict CSP with per-request nonce plus HSTS and other security headers, same-origin checks on state-changing API routes, zod validation on every action, idempotency keys on money writes, an append-only audit log, "sign out of all devices", password reset, and self-service account deletion, and a role-based admin area (admins see counts and activity, never users' financial data). Only `authenticated` has table privileges (never `anon`) and every table has RLS. Only the last 4 digits of an account number are stored. The AI key never reaches the browser.

## Deploy

1. Create a Supabase project, then `supabase link --project-ref <ref>` and `supabase db push`.
2. In Supabase Auth settings set the site URL and add `<your-domain>/auth/callback` as a redirect. Email confirmation is on locally (mail goes to Mailpit); in production configure SMTP.
3. Create an Upstash Redis database and a Cloudflare Turnstile widget.
4. Deploy to Vercel (or any Node host) with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `CONTACT_EMAIL` (shown on the Terms and Privacy pages; have them reviewed by a lawyer before launch).
5. Create the first admin with the service key on your own machine: `pnpm admin:grant you@example.com`. There is no sign-up path to admin.
6. Check `GET /api/health` returns `{"status":"ok"}` and point an uptime monitor at it.

## Known limitations

- PDF export uses English labels and ASCII digits (the PDF library can't shape Bangla). CSV and Excel exports are UTF-8 and keep Bangla text.
- The net-worth trend uses month-end balances of accounts that are active today; debts are included only in the current figure.
- Multi-currency: accounts store a currency code, but there is no FX conversion yet; totals assume BDT.
- Receipt images are not part of backups; backups cover all database records.
- No automated test suite yet. Behaviour was verified manually and against a throwaway Postgres (balances, transfers, RLS isolation, restore round trip).
