# PurseMind: project status and handover

Last session's hand-off (preferences, history, exact next steps): `docs/SESSION_RESUME.md`.

Read this first in a new session. It says what exists, how it works, what was verified, what is missing, and the traps already hit. Last updated: 2026-10-30. Phases 1 and 2 of `docs/SYSTEM_DESIGN.md` are complete on `main`; Phase 3 (queue + worker) is complete on branch `dev` and not yet merged to `main`: notifications, recurring (pg_cron), AI insights, export and restore all run as background jobs; the AI chat stays in-request by design. Open: alerting, and merging `dev`.

## What this is

PurseMind (পার্সমাইন্ড, formerly Hisabai) is a personal finance and wallet manager for people in Bangladesh. One user tracks cash, bank accounts and mobile wallets (bKash, Nagad, Rocket, Upay), income and expenses, transfers, budgets, savings goals, debts, recurring bills, reports, and gets AI insights. Default currency is ৳ BDT. UI is English and Bangla, light and dark, mobile-first.

Owner: GitHub `mostofa-s-cse`. Repo: `mostofa-s-cse/pursemind` (private; renamed from hisabai, GitHub redirects the old name). The owner wants only their own username as author and contributor, so never add co-author trailers or other names to commits.

## Stack

- Next.js 16.4 (App Router, Turbopack), React 19, TypeScript, Tailwind v4, shadcn/ui (base-nova style, built on Base UI, not Radix)
- Supabase: Postgres, Auth, Storage. Client libs `@supabase/supabase-js` and `@supabase/ssr`. No Prisma.
- Forms: react-hook-form + zod v4. Charts: Recharts. Toasts: sonner. Theme: next-themes.
- i18n: `next-i18next` v16 in cookie mode (no `/en` in URLs), namespaces `common auth finance reports ai settings`.
- AI: Google Gemini over plain REST (`src/lib/ai/gemini.ts`, no SDK), default model `gemini-3.1-flash-lite` (override with `GEMINI_MODEL` or Admin > Settings > AI). Key: `GEMINI_API_KEY` (the old name `ANTHROPIC_API_KEY` is still read) or the admin screen.
- Exports: `exceljs` (xlsx), `jspdf` + `jspdf-autotable` (pdf), hand-written CSV.

## Run it

```bash
pnpm install
supabase start                  # Docker; applies supabase/migrations
supabase status -o env          # API_URL + PUBLISHABLE_KEY go in .env.local (see .env.example)
pnpm dev                        # http://localhost:3000
```

Checks (also run in CI): `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm test` (node:test unit tests for validation, cursor, env, session pool), `pnpm build`, `node scripts/check-i18n.mjs`. SQL contract tests (also a CI job, `database`): `pnpm test:sql` runs every `supabase/tests/*.test.sql` against the running local Supabase through `scripts/run-sql-tests.sh` (account-deletion runs as `supabase_admin` because it needs `set role supabase_auth_admin`).

Money amounts are encrypted: `.env.local` needs `DATA_ENCRYPTION_KEY` (`openssl rand -base64 32`; the worker needs it too). After applying migrations 027 to 030 to a database with data, run `pnpm encrypt:backfill` before 031 (the last one, which drops the plaintext).

Background worker (separate process; `pnpm worker:cleanup` runs the hourly file cleanup once; needs `SUPABASE_SERVICE_ROLE_KEY` from `supabase status -o env`, set in `.env.local`): `pnpm worker`. Without it, queued jobs wait (notifications go stale; nothing breaks). Env knobs: `WORKER_CONCURRENCY`, `WORKER_LEASE_SECONDS`. `AI_STUB=1` (web app and worker, dev only; the app refuses to build or start with it in production) returns canned text instead of calling Claude, to test the AI pipeline without an API key; test it against `next dev`, not `next start`.

Scale and security work follows `docs/SYSTEM_DESIGN.md`. Read it before touching rate limiting, queues, caching or auth.
Regenerate DB types after any migration:
`supabase gen types typescript --db-url postgresql://postgres:postgres@127.0.0.1:54322/postgres --schema public > src/types/database.ts`
Apply a new migration to the running local DB with `supabase migration up`; `supabase db reset` wipes local data.

`.env.local` already exists locally (gitignored) and points at the local Supabase. `ANTHROPIC_API_KEY` is empty, so AI shows a "not set up" notice. It also holds Cloudflare's public always-pass Turnstile test keys so the login challenge is exercised in dev. `UPSTASH_REDIS_*` is empty, so rate limiting uses in-process memory locally.
Local test users and demo data: `pnpm seed:dev` (local database only; refuses any other URL). Creates `iqbal@test.com` / `NewPassw0rd1` (admin), `sup@test.com` / `Victim12345` (support), `other@test.com` / `Password123`, and four months of accounts, transactions, transfers, budgets, goals, debts, recurring items and notifications for iqbal and other. Re-running skips users that already have data.

## Features: status

Everything below was built and exercised in a browser unless marked otherwise.

| Area | Route | Status |
|---|---|---|
| Auth (email + password, email confirmation, sign out, protected routes) | `/login` `/signup` | Done; confirmation verified with local Mailpit |
| Password reset (emailed single-use link, validated `next` redirect) | `/forgot-password` `/reset-password` `/auth/callback` | Done, verified end to end |
| Landing page (hero with animated phone preview, wallets marquee, features, budgets/AI/reports spotlights, security, FAQ, CTA; en/bn; signed-in visitors go to `/dashboard`) | `/` | Done, checked in browser (desktop, 390px, light/dark, Bangla) |
| Admin area (same shell as the app: dark fixed sidebar on large screens, drawer on phones; role-based; counts and admin activity only, no user financial data): overview, user list/search/detail, suspend/lift, force sign-out, role change, delete user | `/admin`, `/admin/users`, `/admin/users/[id]` | Phases 1-2 done and browser-verified; `/admin/settings` (platform settings) built but not yet run in a browser; ops dashboards, admin MFA not built. See `docs/ADMIN_PLAN.md` |
| Terms of Service and Privacy Policy (en/bn, public, linked from signup) | `/terms` `/privacy` | Done; plain-language draft, **have a lawyer review before launch** |
| Dashboard (balance, income, expense, savings, budget, charts, health score, period filters) | `/dashboard` | Done |
| Accounts and wallets, archive, delete, balance history | `/accounts`, `/accounts/[id]` | Done |
| Transactions CRUD, search, filters, sort, pagination, receipt upload | `/transactions` + global add dialog | Done |
| Transfers with fee (atomic) | `/transfers` | Done |
| Budgets per category per month, alerts, copy last month | `/budgets` | Done |
| Savings goals, deposit/withdraw, per-day/month needed | `/goals` | Done |
| Debts (lent/borrowed), repayments | `/debts` | Done |
| Recurring transactions (auto-created on load) | `/recurring` | Done |
| Financial calendar | `/calendar` | Done |
| Notes (folders, pin, search, rich text with checklists, trash; encrypted) | `/notes` | Done 2026-11-26, browser-checked (desktop, 360 px, dark); branch `feat/notes-todos`, not merged |
| Todos (due date, calendar marker, reminders) | `/todos`, `/calendar` day panel | Done 2026-11-26, browser-checked; branch `feat/notes-todos`, not merged |
| Notifications (budget, bill, debt, goal) | `/notifications` | Done |
| Reports: daily, weekly, monthly, yearly, category, account, savings, net worth | `/reports` | Done |
| Export CSV, Excel, PDF (background job, signed download) | `POST /api/export`, `/api/jobs/[id]/download` | Done, all formats verified incl. a browser click |
| Settings: profile, language, password, custom categories, security (sign out everywhere, recent activity), delete account (password re-check, background job removes files and the auth user, everything cascades) | `/settings` | Done, verified end to end |
| Health check for uptime monitors | `/api/health` | Done |
| Backup (sync download) and restore (background job, atomic, id remap) | `/api/backup` `/api/restore` | Done, queued round trip verified (UI restore button not click-tested) |
| AI insights (background job) and chat | `/ai`, `/api/ai/insights`, `/api/jobs/[id]`, `/api/ai/chat` | Pipeline verified end to end with `AI_STUB`; never run against the real Claude API |
| AI receipt scanner | `/api/ai/receipt`, button in transaction form | Code done, never run against the real API |

## Verified

- Money logic against a throwaway Postgres: balances, transfers with fee, tamper attempts on `current_balance`, goal contributions, recurring catch-up, debt repayment, rate limiter.
- Cross-user isolation in the app: second user gets 404 on the first user's account URL and empty backup/export. Unauthenticated requests redirect to `/login`.
- Backup restore reproduces identical balances; a malformed file is rejected without touching data.
- Bangla UI, Bangla digits in amount fields, dark mode, 390px mobile layout, desktop layout.
- `tsc` clean, `pnpm build` passes, lint has 0 errors (a few informational warnings about react-hook-form `watch`).
- Phase 1 security (details in `docs/SYSTEM_DESIGN.md`): rate limit tiers return 429 correctly, CSP has no violations in dev and production, idempotent replays create one row and move money once, audit log cannot be forged, Turnstile works end to end, security headers present.

## Not verified or missing

- AI features have not been called with a real `ANTHROPIC_API_KEY`. Prompts, fallback params and the receipt JSON schema are untested end to end.
- No automated tests. Everything was checked by hand.
- Multi-currency: accounts have a `currency` column but there is no FX conversion; all totals assume BDT.
- PDF export is English only (jsPDF cannot shape Bangla). CSV and Excel keep Bangla.
- Net-worth trend uses month-end balances of currently active accounts; debts count only in today's figure.
- Receipt images are not in backups. Receipts are private storage objects under `<user_id>/...`.
- No TOTP MFA, custom email templates, or social login. Local Supabase has email confirmation on (mail goes to Mailpit, API `http://127.0.0.1:54324/api/v1/messages`); production needs real SMTP and the redirect URL.
- Platform settings: stored, enforced in code (sign-up policy and blocklist at the database, feature switches, AI caps/model, banners, maintenance mode) and editable at `/admin/settings`, but neither the screen nor the enforcement paths have been clicked through in a browser. Admin area: no ops dashboards, audit viewer, admin MFA or "send reset email" yet (phases 3-5 and the PKCE note in `docs/ADMIN_PLAN.md`). No first admin exists in production; create one with `pnpm admin:grant <email>`.
- Legal pages are a plain-language draft; set `CONTACT_EMAIL` and get them reviewed before launch.
- Nothing deployed yet. Steps are in `README.md`.
- Phases 4-5 of `docs/SYSTEM_DESIGN.md` are not started: HTTP-level load test, alerting and error tracking, production setup (Upstash, Turnstile, Supabase project, worker hosting).
- The worker needs hosting in production (any container host); without it jobs queue up and `/api/health` reports `degraded`.
- Database-level scale is measured (see "Measured results" in the design doc), but there has been no HTTP-level load test of the Next.js tier yet.
- The dashboard layout still runs `process_recurring` and `syncNotifications` on every hard load; that is the ~120 ms floor on every page and moves to scheduled jobs in Phase 3.
- The transactions list shows "Showing N" with Older/Newest buttons; there is no total count by design (keyset pagination).

## Architecture in one page

```
src/app/(auth)/            login, signup
src/app/(app)/             all signed-in pages; layout loads accounts+categories, runs process_recurring
                           and syncNotifications, wraps TransactionFormProvider + AppShell
src/app/api/               export, backup, restore, ai/{insights,chat,receipt}
src/features/<name>/       schemas.ts (zod, shared) · actions.ts ("use server") · client forms/UI
src/lib/data/              server-only reads (cached with React cache where useful)
src/lib/ai/                model.ts (single askAi, Gemini only), gemini.ts (request and response helpers), context.ts (facts the model may use), guard.ts
src/lib/supabase/          client.ts, server.ts, proxy.ts (session refresh + route gate)
src/proxy.ts               Next 16 name for middleware: global/auth/write rate limits, session gate, CSP nonce
src/lib/security/          rate-limit.ts (tiers), csp.ts, origin.ts (CSRF), audit.ts, turnstile.ts
src/i18n/                  config.ts, server.ts (getT), locales/{en,bn}/*.json
supabase/migrations/       001 init (schema, RLS, triggers, RPCs, grants), 002 net worth, 003 restore,
                           004 security hardening (health, audit_log, idempotency keys),
                           005 query performance (covering index, net worth + balance history rewrites),
                           006 cleanup (drop DB rate limiter) + pg_stat_statements
supabase/bench/            load-test kit: seed.sql, queries.sql, dashboard.pgbench, drift.sql, clean.sql
design-system/hisabai/     UI/UX guidance generated for this app (MASTER.md)
scripts/check-i18n.mjs     key checker for both languages
```

Reads run in Server Components. Writes are server actions that re-validate with the same zod schema and return `ActionResult` (`{ok}` or `{ok:false, error, fieldErrors}`); error strings are i18n keys. After writes they call `revalidatePath("/", "layout")`.

## Rules the code depends on

- Money is `numeric(18,2)`. In TypeScript use `lib/money.ts` (`toPaisa`, `sumMoney`, `subMoney`); never add floats.
- `accounts.current_balance` is owned by a trigger on `transactions` (`signed_amount` is a generated column). Editing it directly is ignored (guarded by `pg_trigger_depth()`).
- Transfers go through RPC `create_transfer`: two `transfer` legs plus an optional `expense` fee, all with `transfer_id`. Legs are not income or expense. Deleting a transfer cascades and restores balances.
- Goal contributions are earmarks only; they never touch accounts or expense totals.
- Debt repayments that use an account become `adjustment` rows.
- Money writes carry a client-generated `requestId` (`client_request_id`, unique per user); a replay returns success without creating anything. Transfers go through `create_transfer(..., p_request_id)`.
- `audit_log` is append-only for clients: no insert/update/delete grants, only the `write_audit()` security-definer function with an event allowlist. Call `audit(event)` from `src/lib/security/audit.ts`.
- Rate limits live in `src/lib/security/rate-limit.ts` (tiers table is in `docs/SYSTEM_DESIGN.md`). New abuse-prone endpoints must pick a tier. Mutating server actions are limited per user centrally in `src/proxy.ts`.
- Every table has RLS (`user_id = auth.uid()`). Composite FKs `(account_id, user_id)` stop cross-user references. Only role `authenticated` has table grants (never `anon`).
- "Today" is Dhaka time (`lib/dates.ts`, week starts Saturday). Postgres functions that need a date take it or default to `Asia/Dhaka`.
- Notification titles are i18n keys and bodies are JSON params, so they render in the reader's language.

## Traps already hit (do not repeat)

1. New Supabase CLI does not auto-grant table privileges to `authenticated`. The init migration grants them explicitly; keep doing that for new tables (default privileges are set too).
2. Never pass components or functions from a Server Component to a Client Component (icons in nav data caused this). Client components import the nav config themselves.
3. shadcn here is Base UI: use `render={<Link/>}` (and `nativeButton={false}` for non-buttons) instead of `asChild`.
4. `cacheComponents` was turned off in `next.config.ts` on purpose; the app is fully dynamic and auth-gated.
5. Native `<select>` (`components/ui/native-select.tsx`) is used for forms on purpose (mobile UX, easy with react-hook-form).
6. Zod schemas parse strings into numbers, so forms use `useForm<Input, unknown, Output>` and send `getValues()` (raw) to the server action.
7. `next-i18next` cookie name is `i18next`; the language switcher writes it. API routes read it from the request cookie.
8. In the shell, `pkill -f "next start"` kills the calling shell itself; kill by PID.
9. Local dev: the `auth` tier allows 20 login/signup POSTs per 10 minutes per IP, and in dev every request is IP `unknown`, so heavy testing trips it. Restart the dev server to clear the in-memory counters.
10. CSP: scripts need the nonce (set in `proxy.ts`, passed to next-themes in `layout.tsx`); styles allow `'unsafe-inline'` on purpose (see design doc). Never add a nonce to `style-src`: it would disable `'unsafe-inline'`.
11. `updateSession(request, requestHeaders)` must keep the forwarded `cookie` header in sync after token refresh, or rotated sessions are lost.
12. Net worth and balance history assume `accounts.current_balance == opening_balance + sum(signed_amount)`. Bulk loads that disable the balance trigger must recompute balances afterwards; check with `supabase/bench/drift.sql`.
13. Under RLS the planner will not use indexes for non-leakproof operators like `ILIKE`; do not add trigram indexes expecting them to help the app (details in the design doc).
14. Kill servers by PID from `ss -ltnp | grep :3000`; `pkill -f` or `pgrep -f` patterns match the calling shell and kill it.
15. Validation: every external input goes through zod (`src/lib/schemas/*`, feature `schemas.ts`, `src/lib/env.ts`). Pages parse search params with `parseSearch(...)`; actions take `unknown` and parse; routes use `safeParse` and return 400. Form date fields must use `isoDate` (real calendar dates).
16. `"use server"` / `"use client"` must be the first statement of a file: `tsc` accepts a misplaced one but `next build` fails (a test guards this).
17. The worker runs under `--conditions=react-server` and cannot import `next/navigation` (needs the client React build); `requireUser` loads it lazily. Worker code reuses app data functions through `runAsUser(...)` with a user-scoped client, never a service-role client (data functions rely on RLS).
18. Browser-tool logs written inside the project (`.playwright-mcp/`) make `next dev` recompile and reload in a loop; it is git-ignored, and testing against `next start` avoids it.
19. In Supabase, new functions are executable by anon/authenticated by default; every migration must `revoke execute ... from public, anon` and grant explicitly (`queue.test.sql` asserts anon can run only `health` and `queue_depth`).
20. Job dedupe keys collapse identical requests only; a different payload while one is active returns `busy` (see `enqueueJob`). Routes that upload a file before enqueueing must remove it when the enqueue is refused.
21. Storage objects cannot be deleted with SQL (`storage.protect_delete`); use the Storage API. Restore/export files are removed by the worker, and stale ones by the hourly cleanup.
22. A test that is skipped is not a pass: keep pure logic out of modules that import `server-only` so it can be unit-tested.
23. The project compiles as CommonJS, so scripts under `worker/` cannot use top-level `await`; wrap in an async `main()`.
24. `gh` has two accounts logged in (`mostofa-s-cse`, `mostofa-shomvob`). Use SSH host alias `github-cse` for this repo; repo-local git identity is `mostofa-s-cse <98970470+mostofa-s-cse@users.noreply.github.com>`.
25. Never call `signOut()` with the default scope on a throwaway client (e.g. to verify a password): the default is global and revokes every session of that user. Use `signOut({ scope: "local" })`.
26. Deleting an auth user cascades as `supabase_auth_admin`, which has no privileges on `public` tables. Triggers fired by the cascade (`apply_transaction_balance`, `apply_goal_contribution`) must be `SECURITY DEFINER` (migration 011). Any new trigger on a user-owned table needs the same thought; `account-deletion.test.sql` catches it.
27. Namespace for validation/error keys passed through `<Field>`/actions is `finance`/`auth` by default; keys from another namespace need the prefix (`settings:danger.errors.wrongPassword`) or the raw key is shown.
28. Never run `git reset --hard` or a discarding checkout over uncommitted work (it cost 11 file edits once). History rewrites go through a separate worktree, `--force-with-lease` and a local backup tag.
29. Dependabot was removed on purpose (its commits showed `dependabot[bot]` as a contributor). Update dependencies by hand and run `pnpm audit`; CI audits.
30. Supabase default grants give `authenticated`/`anon` TRUNCATE, REFERENCES and TRIGGER on new tables; TRUNCATE ignores RLS. Migration 012 revokes them and changes the default privileges; `rls.test.sql` fails if they come back. New tables still need explicit grants (trap 1).
31. Landing/auth visuals are pure CSS + inline SVG (no image files, no animation library). Shared utilities live at the end of `globals.css` (`.mesh`, `.glass`, `.icon-chip-solid`, `.reveal`, `.draw`, `.grow`, `.float`); `.draw`/`.grow` stay paused until the nearest `<Reveal>` sets `data-in`, so put animated SVG inside a `Reveal`. The premium layer (`.aurora`, `.grain`, `.gborder`, `.stage`, `.eyebrow`, `.btn-light`, `.pay-card`) is also in `globals.css`. `.aurora` sets white text, so light-themed cards placed inside it need `text-foreground`. Grid children that hold fixed-width visuals need `min-w-0` and `grid-cols-[minmax(0,1fr)]` or they blow past narrow screens. Numbers and quotes in the preview are sample data and labelled as such; do not add invented stats or testimonials.
32. `profiles` is FOR ALL for its owner, so role/suspension are protected by column grants plus the `profiles_guard` trigger (migration 013). Never re-grant insert/delete/update on `profiles` to `authenticated`, and never read a role from `user_metadata`. New `SECURITY DEFINER` and trigger functions need `revoke execute ... from public, anon` too (`queue.test.sql` lists what anon may run).
33. `service_role` has no table privileges on purpose; server-side privileged work goes through definer functions granted to it (`admin_grant_cli`, the queue functions).
34. Password-reset and confirmation links use PKCE, so the link only works in the browser that asked for it (the code verifier is a cookie there). Anything that sends such an email on someone else's behalf (admin tools) needs the `token_hash` flow first. See `docs/ADMIN_PLAN.md`.
35. Sign-up rules live in a trigger on `auth.users` (migration 015) because the auth server's `/signup` is public. It also blocks users created through the auth admin API while sign-ups are closed. `public_settings()` and `signup_check()` are executable by anon on purpose and must never return the blocklist or allowlist; `queue.test.sql` lists the anon-executable functions.
36. `getSettings()` caches for 30 s per instance and uses a cookie-less client so one cached value is safe for everyone. After saving a setting call `invalidateSettings()`. Do not put `server-only` in `src/lib/settings` (the proxy and the worker use it).
37. Triggers on `auth.users` run as `supabase_auth_admin`, which may not execute our functions: they must be `SECURITY DEFINER` (migrations 011 and 016). Migration 015's sign-up guard was not, and every sign-up failed with "Database error saving new user" until 016. SQL tests run as `postgres` and cannot see this class of bug; `admin-settings.test.sql` now checks `prosecdef`.
38. Newer Supabase images (CLI 2.122) grant `anon` and `service_role` full DML on new public tables by default. Migration 017 revokes them explicitly; never rely on the image's defaults. CI pins CLI 2.109.1, which did not grant them, so CI alone would not have caught it.

## Name and logo (2026-10-30)

The product is now **PurseMind** (পার্সমাইন্ড); slogan "Manage your money with intelligence." / "বুদ্ধিমত্তার সঙ্গে টাকার হিসাব ও পরিচালনা।" The name lives in `src/lib/brand.ts` (`APP_NAME`, `APP_NAME_BN`, `APP_SLUG`); translations say "PurseMind". Logo: a wallet with a card in it and an AI sparkle, `LogoIcon`/`LogoMark` in `src/components/layout/logo.tsx`, favicon `src/app/icon.svg`, `src/app/apple-icon.png`. Backups now carry `app: "pursemind"`; restore still accepts `"hisabai"` files. Repository, package, database and cookie names stay `hisabai` (internal only). pursemind.com/.app/.ai were unregistered on 2026-10-30 but not yet bought.

## Profile picture and password fields (2026-10-30)

Settings → Profile has a photo picker: the browser cuts the middle square, scales it to 384 px, re-encodes it (WebP, JPEG fallback; EXIF is dropped) and uploads it straight to the private `avatars` bucket under `<user id>/`; `setAvatar` stores the path on `profiles.avatar_path` (migration 021: pattern and own-folder check, own-folder storage policies, 2 MB, images only) and deletes the old file. The app shows it through a one-hour signed URL (`getAvatarUrl`) in the user menu and Settings; account deletion removes the `avatars` folder too. Every password field (sign in, sign up, reset, Settings) is the shared `PasswordInput` with its own show/hide eye; Settings asks for the new password twice and the server checks they match (`password-schema.ts`). Settings also asks for the current password (verified server-side with `verifyPassword`, rate-limited with `authAccount`; the new one must differ).

## Confirm dialogs and cursor (2026-10-30)

Destructive confirmations use the shadcn `AlertDialog` through `ConfirmDialog` (`src/components/shared/confirm-dialog.tsx`; focus starts on Cancel). `ConfirmButton` and the transaction detail delete use it. An unlayered rule at the end of `globals.css` gives every clickable control (links, buttons, menu items, select options, tabs, switches) `cursor: pointer` and disabled ones `not-allowed`.

## UI redesign (branch `feat/ui-redesign`, 2026-10-30)

- Shell: shadcn `Sidebar` (collapses to icons, Ctrl/Cmd+B, cookie `sidebar_state`; sheet on phones) for the app and admin; content is `@container/main`, so grids switch on the content width, not the window. Desktop-only sticky footer with version (`NEXT_PUBLIC_APP_VERSION`/`_COMMIT`/`_BUILD_DATE` from `next.config.ts`).
- Reusable form controls in `src/components/shared/`: `AppSelect` (shadcn Select, takes `<option>` children), `DatePicker` (Popover + Calendar, `YYYY-MM-DD`, Bangla locale, shadcn month/year dropdowns, tooltip with the full date), `FormSelect` / `FormDate` (react-hook-form in one line). No native `<select>` or date inputs remain.
- `DataTablePagination` + `?page=&size=` (`src/lib/schemas/pagination.ts`): transactions (table on wide screens, cards on phones) and the admin audit log fetch one page with `count: exact`; pages past the end redirect to the last page.
- Notifications: bell opens a panel with infinite scroll (`listNotifications`, keyset), page has All/Unread tabs and day groups.
- Landing/auth/dashboard: official wallet logos in `public/brands` (from the providers' app-store icons; trademarks, keep for identifying the user's own accounts only), card-style account tiles, cursor effects on the landing page (off for touch and reduced motion), app-coloured toasts and dialogs; custom categories pick from 51 icons.
- Verified in the browser at 360-1440 px, light and dark: no horizontal overflow on any page; the flows above were clicked through.

## Security and legal readiness

Plan and status in `docs/SECURITY_PLAN.md`. Done: recorded consent (migration 018, `TERMS_VERSION` in `src/lib/legal.ts`, sign-up checkbox, blocking re-accept dialog, `terms.test.sql`); two-step sign-in with an authenticator app (migrations 019-020, `/login/mfa`, Settings card, required for staff down to the database); injection review and `searchTerm()`; `mfa` rate-limit tier. Local test users have no MFA factor: enrol your own app before opening `/admin`. Next: Terms and Privacy drafts for lawyer review, MFA (required for admins), retention jobs, production keys and monitoring.

Landing page: the owner kept the original design (dark aurora hero, phone mockup, wallet logos, cursor effects). The calm/midnight/bazaar alternatives were tried and removed; Terms and Privacy keep the shared `PublicHeader`/`PublicFooter` from `public-chrome.tsx`.

## Suggested next steps

0a. **Admin role (resume here)**: phases 1-2 done. Phase 3 is built (migration 015, settings reader, enforcement, `/admin/settings` screen and `saveSetting`) and tested at unit/SQL level, but nothing has been checked in a browser yet. Follow "Resume here (phase 3)" in `docs/ADMIN_PLAN.md`. After that: the token_hash email flow for admin-sent reset emails, see `docs/ADMIN_PLAN.md` and tick its checkboxes as pieces ship. Need the first production admin's email.
0. Continue `docs/SYSTEM_DESIGN.md` with Phase 3 (pgmq queue + worker; move recurring and notifications to cron, AI/export/restore to jobs).
1. Put a real `ANTHROPIC_API_KEY` in `.env.local` and exercise `/ai` (three insight types, chat) and the receipt scanner; fix prompt or schema problems.
2. Add automated tests: SQL tests for the money rules (RLS matrix is done; the runner and CI job exist; add files under `supabase/tests/`), plus Playwright flows for sign up, add account, transaction, transfer, budget.
3. Production setup: create a Supabase project, `supabase db push`, set auth redirect URLs, SMTP and `CONTACT_EMAIL`, deploy to Vercel and host the worker.
4. Multi-currency with FX rates; Bangla-capable PDF (embed a Bengali font or render server-side HTML to PDF).
5. Polish: onboarding checklist after signup, empty-state illustrations, PWA install, more receipt/OCR hints, per-account reconcile tool.

## Offline and server errors (2026-10-30)

A server action called from the browser throws (instead of returning `{ ok: false }`) when the network is down or the server fails, and inside a transition that replaced the whole page with the error screen. Every client call now goes through `guard()` (`src/lib/net/guard.ts`): a throw becomes `{ ok: false, error: "common:errors.offline" | "common:errors.server" }`, so the existing `toast.error(t(res.error))` paths show "You're offline..." or "Our server had a problem..." (en/bn). The `common:` prefix makes the key resolve in any namespace; `scripts/check-i18n.mjs` understands `ns:key`. Redirect and not-found signals are re-thrown. Fetch-based flows (restore, export, AI, receipt scan, avatar) use `isNetworkError` and `pollJob` returns code `offline`/`server`. `ConnectionStatus` (root layout) shows a pill while the browser is offline and "Back online" after. The route error page (`app/error.tsx`) says "No internet connection" when the error looks like a network failure. Rule for new code: wrap every client-side server-action call in `guard()` and show `res.error` for failures that carry no `fieldErrors`.

## Admin-editable rate limits (2026-10-30)

`/admin/settings` has a "Rate limits" card (setting key `rate_limits`, migration 022): changes per user per minute (`write`, 10-600), requests per IP per minute (`global`, 60-3000), exports per user per hour (1-200), restores per user per hour (1-50). Blank means the built-in tier value in `src/lib/security/rate-limit.ts`. A saved number goes through `rateLimit(tier, id, override)`: the proxy and the export/restore routes read it from `getSettings()` (30 s cache, same as the AI caps). Bounds are enforced in the form schema and again in `admin_set_setting`, so a typo cannot switch limiting off. Sign-in, per-account sign-in, MFA, password-reset and admin tiers are NOT settable on purpose (they stop guessing attacks). The AI caps stay under "AI model and limits". Changing a number starts a fresh counter for that tier. SQL tests cover accept/reject; the admin screen itself was not clicked through in a browser (needs an MFA-enrolled admin).

Trap: a `stable` SQL function such as `public_settings()` does not see a write made earlier in the same statement, so SQL tests must read it in a separate statement.

Expired session: with no valid session the proxy redirects a server-action POST to /login, which the client reports as "An unexpected response was received from the server" (it looked like a server error). `guard()` now probes a protected page (`HEAD /dashboard`, `redirect: manual`); if that redirects, it shows "Your session has expired" and goes to `/login?next=<current path>` after 1.8 s. Rate-limit (429) and maintenance (503) replies to an action POST still show the generic server message.

## Loading screens, images, caching, receipts (2026-10-30)

Every signed-in route has a `loading.tsx` skeleton (`src/components/shared/skeletons.tsx` blocks copy the real cards, grids and spacing); `(app)/loading.tsx` and `(admin)/loading.tsx` are generic fallbacks. Skeletons announce "Loading" once (`role=status aria-busy`) and hide the grey blocks from screen readers. Auth, landing and legal pages are fast/static and have none. To check a skeleton, add a temporary `await new Promise(r => setTimeout(r, 3500))` at the top of a page (delaying the response from outside only delays the loading shell too).

Images: wallet logos use `next/image` with `loading="lazy"`; avatars decode async; QR is lazy. Caching: `/_next/static` and fonts are immutable (Next); `/brands/*` has a week of `max-age` plus a day of stale-while-revalidate; optimized images live 31 days (`images.minimumCacheTTL`); client router cache keeps visited pages 30 s (`experimental.staleTimes`, saving clears it through `revalidatePath`); platform settings 30 s in memory. Per-user pages and API replies are deliberately NOT cached on the server or CDN (money data). Dev mode shows no-cache for images; check in a production build.

Receipts: limit is now 2 MB everywhere (`src/lib/receipt.ts`, scan endpoint schema, storage bucket via migration 023). The form warns before uploading (size shown, or wrong file type) and the picker is a real button that clicks a hidden input (the old visually hidden input inside a label did not open the picker for the owner). The "Scan with AI" button only appears after an image is attached.

## Account and card details on accounts (2026-10-30)

Bank and savings accounts take optional bank name, account number, holder name, branch, address, card number, valid-thru (MM/YY) and card type (Visa, Mastercard, American Express, UnionPay, Nexus, Other); migration 024 adds the columns (with CHECKs) and re-creates `restore_backup` and the backup schema so a restore keeps them. They live in a collapsible "Bank and card details" section of the account form and in a panel on the account page (account number masked with show and copy buttons, `sensitive-value.tsx`). **The full card number is never stored**: whatever is typed, only the last 4 digits are kept (`card_last4`; the DB CHECK refuses anything longer), plus expiry and type. Never store a CVV, PIN, OTP or password. The account number is stored in full (private to the user by RLS) and `account_last4` is filled from it when left blank. The AI context only gets account name, type and balance, never these fields. If the owner later wants the full card number, it needs app-level encryption with a managed key first.

## Report files and copy buttons (2026-10-30)

Exports are named `PurseMind-Transactions-Report_<from>_to_<to>.<pdf|xlsx|csv>` (`exportFilename`, used for the signed-URL download name). PDF (A4 portrait, `buildPdf` in `src/lib/export/generate.ts`): brand header band with wallet mark, period, "Prepared for" (the profile's full name) and generated date, four summary cards, spending-by-category bars, striped transactions table with income green and expenses red, running header and "Page X of Y" footer. Excel: "Summary" sheet (KPIs and category table) plus "Transactions" sheet (real dates, number formats, filter, frozen header, zebra rows, totals row, print setup). CSV unchanged apart from the name. **The PDF cannot show Bangla** (jsPDF built-in fonts are Latin only and it does no complex-script shaping), so such text prints as `?` and the last page says to use Excel or CSV. To render the PDF for a visual check: `brew install poppler`, then `pdftoppm -r 70 -png file.pdf out`.

Account page: every detail (bank, account number, holder, branch, address, card type, last 4, valid thru) has a copy button (`src/components/shared/copy-button.tsx`; the account number also has show/hide). Wallet accounts have no detail fields yet.

Update (owner's decision, same day): the **full card number is now stored** (`accounts.card_number`, 12-19 digits, migration 025), like the account number, shown with an eye and a copy button on the account page, typed with spaces in groups of four. `card_last4` stays as the short form (filled from the number; older rows and a bare 4-digit entry keep only that). The section is called "Account and card details". Still never store a CVV/CVC, PIN, OTP or password. The number is plain text in Postgres, protected by RLS (own rows only), and it is included in the user's backup file; the AI context never receives it. If this app ever serves strangers at scale, revisit app-level encryption (a key in server env, decrypt only for the account page) before production.

Scrollbars (end of `globals.css`): macOS-style, no track, slim rounded thumb that darkens on hover, light and dark variants (`--scroll-thumb`). Chrome, Edge and Safari use `::-webkit-scrollbar`; Firefox gets `scrollbar-width: thin`. Do not set `scrollbar-width` or `scrollbar-color` for WebKit browsers: Chrome then ignores the pseudo-element rules. `.no-scrollbar` still hides them. Dev server note: after editing `globals.css` the dev CSS can go stale; `rm -rf .next` and restart `pnpm -s dev`.

Where "hisabai" still appears on purpose (changing these would break running things; the product name everywhere a user or a reader sees is PurseMind): `supabase/config.toml` `project_id` (it names the local Docker containers, `supabase_db_hisabai`, used by `scripts/run-sql-tests.sh`, `scripts/seed-dev.mjs` and the SQL test headers); pg_cron job names `hisabai-*` (migration 007); the Redis key prefix `hisabai:rl:` in `rate-limit.ts` (renaming resets live counters); the backup file tag `app: "hisabai"` that old backups carry and `restore_backup` still requires (the web layer maps new files, tagged `pursemind`, to it); old migration comments; the `design-system/hisabai/` folder; and the example address `help@hisabai.app` in `env.test.ts`. package.json `name` is now `pursemind`.

## Vercel deploy (2026-10-30)

Project `mostofa-s-cse/pursemind` builds on Vercel from `main`. The first build failed with `Invalid environment configuration: NEXT_PUBLIC_SUPABASE_URL ... NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ... undefined` while collecting page data: those two are inlined into the browser bundle at build time, so they must exist in Vercel before the build (Project Settings > Environment Variables, Production; changing them needs a redeploy). The build failing here is a good guard, a build without them would ship a broken site. Set in the web app: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the production Supabase project), `NEXT_PUBLIC_SITE_URL` (the production https URL), `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (both or neither), `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` (both or neither), `CONTACT_EMAIL`, and optionally `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL`. Never set `SUPABASE_SERVICE_ROLE_KEY`, `WORKER_CONCURRENCY` or `AI_STUB` on Vercel. The background worker (exports, AI insights, restores, account deletion, notifications) cannot run on Vercel functions: host it separately (a small always-on Node process with the service-role key).

## Hosted Supabase project set up (2026-10-30)

Hosted project ref `nxqqgsomtkloenjksryd` (region ap-northeast-2). It used to belong to another app; on 2026-10-30 the owner confirmed it should be wiped: all auth users deleted, the 7 old tables and the `UserRole` type dropped, the old public `receipts` bucket removed (it was public; migration 001 would have kept it public because of `on conflict do nothing`), then migrations 001-025 applied with `supabase db push --db-url <session pooler url> --yes`. Checked after: 17 public tables all with RLS, buckets exports/imports/avatars/receipts all private, `anon` and `service_role` have no table privileges, 3 pg_cron jobs present, 25 migrations recorded. The platform's `rls_auto_enable` helper in `public` was left alone. First admin seeded: `mostofa.s.cse@gmail.com` (created through the Auth admin API with a random password, then `pnpm admin:grant`); change the password after the first sign-in. Still to do in the Dashboard (not reachable from SQL): Authentication > enable TOTP MFA, set Site URL and redirect URLs to the production site, configure real SMTP. To run migrations on it later: `supabase db push --db-url "$PGURL" --yes` with the Dashboard > Connect > Session pooler URL in `PGURL` (never commit it; reset the database password if it was pasted anywhere).

## Email templates (2026-10-30)

Branded, responsive, dark-mode aware HTML emails for Supabase Auth (confirm sign-up, reset password, magic link, change email, invite, reauthentication), English with a Bangla line, emerald hero with the wallet mark, big button, copy-link fallback, security note. Source of truth: `scripts/build-email-templates.mjs` (one shared layout, six bodies); output in `supabase/templates/*.html` plus `subjects.json`; `supabase/config.toml` points the local stack at them (restart `supabase start` to see them in Mailpit). Hosted project: all six were pasted into Dashboard > Authentication > Emails > Templates on 2026-10-30 (the sign-up and reset ones are what the app sends; they use `{{ .ConfirmationURL }}`, so PKCE links keep working). To change the design: edit the script, run it, paste the changed files again (the Playwright trick used: `page.route` to serve the local file to the dashboard page, then `monaco.editor.getEditors()[0].setValue(html)` and Save). The wallet logo is drawn with nested table cells (no image), because mail apps often block remote images and the first version, `{{ .SiteURL }}/apple-icon.png`, showed as a broken image while the site was not deployed. The dashboard throttles saves ("ThrottlerException: Too Many Requests"), so pasting all six at once can fail on the last one: wait a minute and save again. Not yet done: SMTP password (Gmail App Password) in Dashboard > Authentication > Emails > SMTP Settings; until then Supabase's built-in sender is used, which is rate limited and only delivers to the project team's addresses.

## Sign-in and sign-out speed and feedback (2026-10-30)

Measured against the hosted project (Seoul) from a dev server in Bangladesh, a sign-in took 4-5 s of server time and sign-out had no feedback at all; against local Supabase it is about 1 s. The cost is network round trips (Supabase 150-250 ms each, Upstash 160-600 ms), which add up when they run one after another. Changes: `proxy.ts` starts the settings read, the global and auth rate limits and the session refresh together (one wait instead of three), and runs the write limit beside the maintenance role check; `signIn` runs the bot check and both rate limits together; `vercel.json` pins functions to `icn1` (Seoul, next to the Supabase project; a function in the US east would add about 200 ms to every query); keep Upstash in a nearby region too (Tokyo or Singapore). Feedback: `BusyOverlay` (portaled full-screen ring around the logo plus "Signing you in..." / "Creating your account..." / "Signing you out...") while those actions run, and `src/app/loading.tsx` so the first render of the signed-in shell (which waits for the user and a few queries before the per-page skeletons can show) is never a frozen page. Trade-off to know: because the session refresh now starts beside the global rate limit, a request that is rate limited has still triggered one auth call. Testing against the hosted database from a laptop is slow by nature; use local Supabase (`.env.local`) for day-to-day work.

## Vercel: production is `main` only (2026-10-31)

Production (https://pursemind.vercel.app, built from `main`, served from `icn1`) builds and runs; `/api/health` answers `db: true`. The red "Vercel: failure" marks on `dev` and `feat/*` commits came from **Preview** builds: all seven Vercel environment variables are scoped to Production only, so previews had no Supabase variables and failed at "Failed to collect page data" ("Invalid environment configuration"). Previews are not wanted (they would talk to the production database), so `vercel.json` has `ignoreCommand` that skips every build whose branch is not `main`. `/api/health` shows `status: degraded` while the job queue has an old queued job: the background worker is not running anywhere yet, host `pnpm worker` on an always-on server. Housekeeping still to do in Vercel > Settings > Environment Variables: delete `SUPABASE_SERVICE_ROLE_KEY` and `WORKER_CONCURRENCY` (worker-only, must never be in the web app) and mark `UPSTASH_REDIS_REST_TOKEN` sensitive.

## Sign-up confirmation landing (2026-10-31)

The sign-up email link now returns to `/auth/confirmed` (`src/app/auth/confirmed/route.ts`), not `/auth/callback`: by the time the browser arrives with `?code=`, the auth server has confirmed the address, so the person is sent to `/login?confirmed=1` with "Your email is confirmed. Sign in below" and no session is kept (an exchanged code is signed out locally at once; if the exchange fails because the link was opened in another browser or twice, the message is shown anyway). A missing or malformed code goes to `/login?link=invalid`. Password recovery still uses `/auth/callback?next=/reset-password` and does sign the person in. The home page also forwards a stray `/?code=` to `/auth/confirmed`: that happens when the auth server ignores `emailRedirectTo` and falls back to the Site URL, usually because `NEXT_PUBLIC_SITE_URL` in Vercel is not `https://pursemind.vercel.app` or the address is not on the Redirect URLs list (`https://pursemind.vercel.app/**` is). Check both when a link lands on `/`.

## Mobile fixes and Google sign-in (2026-10-31)

- Account card balance no longer truncates on phones (container-query font size, `account-card.tsx`).
- Export: after the file is ready the toast stays 30 s with a **Download** button, because mobile browsers can block a download started without a tap (`export-menu.tsx`).
- Bangla: `html[lang="bn"]` uses Hind Siliguri first (digits from Noto Sans Bengali, see below), 106.25% size, line-height 1.7 (`globals.css`).
- Email links that reach `/` with the result in the URL fragment (`#access_token`, `#error=...`, common in phone mail apps and link scanners) are sent to `/login?confirmed=1` or `/login?link=invalid` by `LinkLandingRedirect`. `?confirmed=1` is only a message flag; the real gate is the auth server's "Confirm email" setting (check it is on for the hosted project).
- "Continue with Google" on login and sign-up (`signInWithGoogle`, `google-button.tsx`, Supabase Google provider, returns through `/auth/callback`). Needs the Google OAuth client ID and secret in Dashboard > Authentication > Providers > Google, with `https://nxqqgsomtkloenjksryd.supabase.co/auth/v1/callback` as the Google redirect URI. Not yet browser-tested.

Sign-up polish (2026-10-31): the Terms/Privacy links on the sign-up page carry `?from=signup`, and the legal pages' Back link then returns to `/signup` (default `/login`, never the home page). Under the Google button on sign-up there is a consent line with the same links, because Google sign-up skips the checkbox.

Google sign-in landing (2026-10-31): when the auth server fell back to `/?code=` the home page forwarded it to `/auth/confirmed`, which signed every code out and showed "email confirmed", so a successful Google sign-in only showed that message. `/auth/confirmed` now keeps the session when the user's provider is not `email` (audit `login`, authenticator step if enrolled, then `/dashboard`). `/auth/callback` also audits Google sign-ins and asks for the authenticator code. Still check Site URL and Redirect URLs in the Dashboard so the code reaches `/auth/callback` directly.

## Admin: AI key, site defaults, delete with a grace period (2026-10-31)

Migration `026_admin_defaults_secrets_grace.sql` (apply to the hosted project with `supabase db push` **before** deploying this code: the admin pages call the new functions).

- **AI key from the admin screen** (`/admin/settings`, "AI key"). The key is encrypted in the web app with AES-256-GCM (`src/lib/secrets.ts`, key in `SECRETS_ENCRYPTION_KEY` = `openssl rand -base64 32`, set it in Vercel **and** on the worker host) and stored as ciphertext in `app_secrets` (no grant, deny-all policy; reachable only through `admin_set_secret`, `admin_clear_secret`, `admin_secret_status` and `get_secret_cipher`). The screen only ever shows the last four characters; the audit log holds the name and last four. `getAiKey()` (`src/lib/ai/key.ts`) prefers the stored key over `ANTHROPIC_API_KEY`, caches 30 s, and falls back to the environment key if decryption fails. Without `SECRETS_ENCRYPTION_KEY` saving is disabled with an explanation. Losing that key means the stored AI key must be entered again. The ciphertext can be read by any signed-in user (the AI routes run as the user) but is useless without the server's key.
- **Site defaults** (`defaults` setting): default language (or "follow the browser" = unset) and default theme. The proxy sets the `i18next` cookie for a visitor who has none; `ThemeProvider` takes `defaultTheme` from the setting. A person's own language choice or theme toggle always wins.
- **Delete user with a grace period** (`deletion` setting, 15 or 30 days, default 30). `admin_schedule_user_deletion` suspends the user at once and sets `profiles.deletion_purge_at`; **Restore account** (`admin_restore_user`) cancels it; `purge_due_deletions()` (pg_cron daily, 03:23) queues the existing `account.delete` job once the day has passed, and restore is refused after that. Lifting a suspension on a scheduled user is refused (use Restore). The user's own Delete account button is unchanged (immediate). If pg_cron is not available, call `purge_due_deletions()` from somewhere else daily.
- Tests: `admin-secrets.test.sql` (new), `admin-users.test.sql` (grace, restore, purge), `secrets.test.ts`, more cases in `settings-schemas.test.ts`. Not yet clicked through in a browser: the AI key card, the defaults and deletion cards, and schedule/restore on a user page.

## Hidden balances and clearer Bangla digits (2026-10-31)

- Balances on the dashboard hero, `/accounts` (total and each card) and the account detail page start hidden (`••••••`); tapping one shows all on that page, tapping again hides. State is in memory only (`src/components/shared/private-amount.tsx`), so a reload hides them again. Month income/expense stay visible.
- Bangla keeps Bangla digits. Text stays Hind Siliguri; only the ten digits (`unicode-range: U+09E6-09EF`) come from Noto Sans Bengali (`src/app/fonts/`, `bengaliDigits` in `layout.tsx`) because Hind's "১" is small and slanted. Latin digits were tried and dropped at the owner's request.
- Account cards grow past their 1.586 ratio when they hold many details (`flex aspect-[1.586] overflow-clip`, inner `flex-1`), so the balance is never cut off, checked at 320 and 390 px in en and bn.
- App header on mobile: name and language button both stay; below `sm` the gaps, padding and icon buttons are smaller (language label `text-xs`, logo text `text-base`; icon buttons `size-8` and no gap only under 380 px) and under 340 px the logo picture hides so the name never runs into the icons in Bangla. Checked at 390, 360 and 320 px. (Name hidden with picture only was tried and the owner wanted the name kept.)

## Encrypted money amounts, phase 1 (2026-11-05, branch `feat/encrypt-amounts`)

Plan: `docs/superpowers/plans/2026-11-05-encrypt-amounts-phase1.md`. A copy of the database alone no longer shows the money in `transactions`, `transfers`, `recurring_transactions` and `accounts` (opening balance).

- **How:** each amount is AES-256-GCM ciphertext in an `_enc` text column (`amount_enc`, `fee_enc`, `opening_balance_enc`), written by the app with `DATA_ENCRYPTION_KEY` (`src/lib/money-crypto.ts`, reuses `src/lib/secrets.ts`). The plain text inside is integer paisa, padded to 20 characters so the ciphertext length does not show an amount's size; table, column, row id and owner are bound in as AAD, so a value cannot be moved to another row or user. Readers throw on a missing key or a value that does not decrypt; they never show 0. **Losing the key loses every amount: back it up.** `DATA_ENCRYPTION_KEY` is required in production and by the worker.
- **What stays readable in the DB:** dates, types, categories, account ids, descriptions, notes. Phase 2 (not done): `budgets`, `savings_goals`, `goal_contributions`, `debts`, `debt_payments`, `financial_insights`.
- **What moved out of Postgres:** the balance triggers (a balance is now opening + signed sum of decrypted transactions, computed per request in `src/lib/data/ledger.ts`), the report functions (`src/lib/data/aggregates.ts`), `create_transfer` (the app builds the rows in `src/features/transfers/build-transfer.ts`, `create_transfer_rows` writes them in one transaction), `process_recurring*` (`src/lib/recurring/`, run by the worker every 10 minutes and right after a rule is saved) and the amount handling of `restore_backup`. Sorting by amount happens in the app. Every request that needs a balance or report reads and decrypts all of the user's transactions (pages of 1000): fine for thousands of rows, revisit past ~50k.
- **Markers:** Postgres has no key, so a backup restore, the conversion of old rows (migration 029) and `scripts/seed-dev.sql` write `'plain:<paisa>'` into the `_enc` column; `sealMarkers` (`src/lib/data/seal-markers.ts`, via `seal_amounts`) replaces them with ciphertext. The restore job does it right after the restore, the worker re-checks every 10 minutes (`worker/seal-sweep.ts`), `pnpm encrypt:backfill` does it for every user (needs the worker env; it first calls `mark_plain_amounts()` for rows an old writer added). Sealing first checks that the key opens an amount that is already sealed, so a wrong key writes nothing. Readers refuse a marker. Bill reminders no longer store the amount (notification bodies are plain text). `pnpm seed:dev` runs the backfill itself.
- **Migrations:** 027 adds the `_enc` columns, drops the balance trigger and unschedules the old `hisabai-recurring-tick` pg_cron job, 028 `recurring_due_users` (ids only, for the worker), 029 markers, `seal_amounts`, `mark_plain_amounts`, 030 `create_transfer_rows`, 031 drops the plaintext columns, the covering index and the old SQL; it refuses to run while any row is unsealed, and is the point of no return. **Rolling this out on a database with real data: follow `docs/ENCRYPTION_ROLLOUT.md`.** Dropped columns leave old values in dead rows and in earlier backups: run `VACUUM FULL` on the four tables and let pre-migration backups expire before counting a leak as harmless.
- **Backups:** the downloaded JSON still holds plain amounts (it is the user's file and restores anywhere). 029 also fixed `restore_backup` refusing files with `app = "pursemind"`.
- **Tests:** `money-crypto`, `row-mappers`, `aggregates`, `ledger-core`, `seal-markers`, `backup-export`, `build-transfer`, `recurring/plan` and `recurring/run`, worker `recurring-sweep`; SQL `amount-columns` and `amount-sealing`. Checked against the local DB as a real user under RLS: transfer with fee, 0.1 + 0.2, recurring catch-up (3 due, none on the second run), cleanup back to the starting balances; all pages render with decrypted numbers. Not clicked through in the browser: creating and editing records through the forms (the terms dialog was in the way).

## Jobs without a worker host: run inside Vercel (2026-11-05, branch `feat/vercel-jobs`)

Production has no always-on worker (Vercel cannot run one), so exports, restores, AI insights and account deletions sat in the queue (the oldest, an export, since 1 Nov). The same job code now also runs inside Vercel functions:

- `worker/execute.ts` (one job, moved out of `worker/index.ts`, behaviour unchanged) and `worker/drain.ts` (claim and run until the queue is empty or the time budget ends). `src/lib/jobs/serverless.ts` wires them to the service-role client and the per-user session pool.
- **On demand:** `/api/export`, `/api/restore`, `/api/ai/insights` and the delete-account action call `drainSoon()` after enqueueing. It uses Next's `after()`, so the job runs right after the response, inside the route's `maxDuration` (300 s). A PDF is ready within seconds, no worker.
- **Daily safety net:** `GET /api/cron/jobs` (Vercel Cron, `vercel.json`, 03:00 UTC, the most the free plan allows) drains anything left (also the old queued jobs), posts due recurring transactions, seals leftover amount markers and clears expired exports. It answers 401 unless `Authorization: Bearer <CRON_SECRET>` matches (`src/lib/jobs/cron-auth.ts`). **Set `CRON_SECRET` (16+ random characters) in Vercel, Production.** `/api/cron` is in the proxy's public paths because it authenticates itself.
- **Vercel needs:** `SUPABASE_SERVICE_ROLE_KEY`, `DATA_ENCRYPTION_KEY`, `CRON_SECRET`, plus the usual public ones. The service role key is now in the web app's environment: mark it Sensitive and keep it out of client code (it is only imported by `src/lib/jobs/serverless.ts`).
- **Limits:** a restore can take longer than the 300 s function limit for a very large backup; its lease then expires and the next drain retries it (a restore wipes and rebuilds, so a retry is safe). With the free plan nothing runs between the daily cron and the next user request, so recurring transactions post on the next export or at 03:00 UTC. Hosting a real worker is still the better setup if volume grows (`pnpm worker`, see the worker notes above); both can run together, the queue never hands one job to two runners.
- **Tests:** `worker/drain.test.ts`, `src/lib/jobs/cron-auth.test.ts`; checked locally with no worker running: a PDF job ran to `succeeded` (279 rows, 469 KB) and `/api/cron/jobs` returned 401 without the secret and `ran: 3` with it.

## Dashboard redesign (2026-11-05, not committed yet)

A premium pass over `/dashboard`, desktop and phone, light and dark. Same data layer, same Recharts and server components; no new dependency.

- **Hero:** total balance with the 30-day change, a 30-day balance sparkline, an allocation bar (bank, wallets, cash, savings) with each share, and the account logos. On phones the logos cap at four plus a "+N" chip.
- **KPI cards** (income, expenses, net, savings) show the change against the previous period of the same length (`priorRange`, `pctChange`), coloured by whether the direction is good news (`DeltaBadge`), and a sparkline when the period has a real shape (three or more non-zero points). They swipe on phones, a row of four on desktop.
- **Insights strip:** savings rate, daily average spend, biggest spending day, top category, all worked out from the numbers.
- **Quick actions** (phones only): income, expense, transfer.
- **Charts:** income vs expenses with gradient bars, spending trend, category donut with ranked bars, a 13-week **spending heatmap** and a **weekday average** chart. Axis labels use `formatAxis` (compact in English, grouped digits in Bangla).
- **Coming up:** recurring bills and debts due in 14 days or overdue. Budget and goals cards are compact when empty. Debts are one card with both sides. The health card moves to the end on phones.
- **Code:** pure logic in `src/lib/data/dashboard-insights.ts` and `balanceSeries` in `aggregates.ts` (tested); `getDashboard` returns `compare`, `insights`, `balance30`, `heatmap`, `allocation`, `upcoming`. New pieces live in `src/features/dashboard/` and `src/components/charts/sparkline*.tsx`. Styles (`panel-surface`, `kpi-*`, `heat-*`, `fade-up`) are at the end of `globals.css`; after editing it, `rm -rf .next` and restart dev (stale CSS trap).
- **Second pass (senior review):** a **spending pace** chart (running total against the period before, day by day, for periods up to ~2 months; the 6-month trend stays for longer periods and moves to its own row otherwise), a **month-end forecast** chip (balance + scheduled recurring income - scheduled bills - the usual daily spend of the last 30 days; an estimate, labelled as such), each category's **change against the previous period**, **net worth** under the balance (accounts + owed to you - you owe), a time-of-day **greeting** (Asia/Dhaka), a **getting-started checklist** that disappears when done, and a loading skeleton that mirrors the new layout. Percent changes are capped at "999%+" (`formatDeltaPct`). The heatmap is one screen-reader summary instead of 91 labelled squares. **Resilience:** the nice-to-have queries (previous period, daily spending, recurring rules, upcoming debts, previous categories) go through `soft()` in `getDashboard`: if one fails the dashboard still renders without it and the error is logged. Charts get plain strings, never functions, from server components (a function prop broke the pace chart once).
- **Customize (hide widgets):** a "Customize" button in the dashboard header opens a dialog with one switch per optional widget (`WIDGET_IDS` in `src/features/dashboard/widgets.ts`; the balance card is always on). **Each switch saves at once** (no Save button): the dashboard behind the dialog updates, a failed save puts the switch back with an error, and saves are sent in order so the last click wins. "Show all" resets, "Done" closes. It saves to `profiles.dashboard_widgets` (`{"hidden": [...]}`, null for the default; migration 032, a small JSON object enforced by a check, update granted per column) through `saveDashboardWidgets`, so the layout follows the user to every device. The page reads it with `parseHidden` (unknown ids are ignored) and lays out the rest: a row with one widget left goes full width, a column with both widgets hidden disappears (`Row` in `dashboard/page.tsx`). **Deploy order: apply migration 032 first**; without it the page still renders, but every switch fails with an error and goes back. The shared `Switch` (`components/ui/switch.tsx`) was changed too: 40x22, green when on, a visible grey when off, always a white thumb (the old dark thumb looked like a hole in dark mode); this applies to the admin settings switches as well. Tests: `widgets.test.ts`, `supabase/tests/dashboard-widgets.test.sql`.
- **Checked:** 390 px and 1440 px screenshots, light and dark, against the local demo data. Not checked: tablet widths, tapping the quick actions, swiping, screen-reader output.

## Calendar redesign (2026-11-05, not committed yet)

`/calendar` is a month overview with a day panel. Logic in `src/lib/data/calendar-insights.ts` (`monthCells`, `calendarHeat`, `monthSummary`, tested); pieces in `src/features/calendar/`.

- **Month bar:** previous, next and "Today", plus the month's income, expense and net (masked like every amount) and how many days had spending.
- **Grid:** Saturday-first weeks of whole rows; each day's background deepens with that day's spending against the busiest day (`cal-heat-1..4` at the end of `globals.css`), Friday and Saturday are tinted, today is a filled number, a bell badge shows bills and debts due. Phones show dots instead of amounts (they were cut off); amounts are in each cell's tooltip and in the panel. Day links use `scroll={false}` so picking a day does not jump the page.
- **Day panel** (beside the grid on desktop, sticky; below it on phones): the picked day's totals, what is due, its transactions and an "Add transaction" button. Opening the current month with no day picked selects today, so the panel is never empty. With no day picked in another month it shows what is due that month and the three heaviest spending days.
- A loading skeleton that mirrors the layout. After editing `globals.css`, `rm -rf .next` and restart dev.

## Performance audit and speed-up (2026-11-05, not committed yet)

Measured first, on a production build against the local database, with a heavy user (6,000 encrypted transactions, `perf@test.com`, local only) and a light one (124). Numbers are server time for the whole page (`responseEnd`), after warm-up.

**What was slow**
- Every page (the layout too) loaded and decrypted the user's whole ledger: 7 sequential requests of 1,000 rows plus decrypting every row, on every click. Cost grew with history: about 60 ms extra for 6,000 rows, so seconds for a long history.
- Two auth-server round trips per page view (proxy and `requireUser`).
- Per page: about 17 Supabase calls. A per-IP Redis call on every request, even for signed-in users (and one IP is shared by many people on mobile networks).
- My own earlier change ran the job queue on every page view (the enqueue call also "succeeds" when it returns an old job).
- Weight on first visit: translation JSON for every namespace and both languages in every page (up to 128 KB inline), 355 KB of fonts in 11 files (a 105 KB font for ten digits), the browser Supabase client (59 KB gz) on every page.

**What changed**
- `loadLedger` (`src/lib/data/ledger.ts`) keeps the decrypted ledger in memory per user, valid while `profiles.ledger_version` is unchanged. The database bumps it once per statement when a transaction or account of that user changes (migration 033, statement-level triggers, tested in `ledger-version.test.sql`), from any instance, the worker or a restore. The version is read with the profile every page already loads, so the check costs nothing. Bounded by rows (150,000) and age (10 min), `LedgerCache`. Without the column the app still works, just uncached.
- The layout needs only account names, so it uses `listAccountOptions` (id and name, one small query) and never loads the ledger. This also stops card and account numbers from being sent to the browser on every page.
- When the ledger is loaded, the first page returns the total and the remaining pages are fetched together (`allRowsParallel`).
- `getClaims()` instead of `getUser()` in the proxy and `requireUser` (`src/lib/supabase/claims.ts`): the token is verified against the project's public keys (production already signs with ES256), no auth-server call. Trade-off: a ban or sign-out is noticed when the token expires (Supabase JWT expiry); admin and support actions are still checked in the database on every call.
- The per-IP limit applies only to visitors who are not signed in (`limitsByIp`).
- Notification drain at most every 30 s per instance (`createThrottle`).
- Translations: only the namespaces client components use, only the current language. Fonts: Hind Siliguri Bengali subset only, three weights; Plex three weights; digits font subset to the ten digits (105 KB to 4 KB); display and mono fonts not preloaded. The add-transaction form (`transaction-form-body.tsx`) and the Supabase browser client load on idle or on first use.

**Result (heavy user, server time, ms):** budgets, goals, debts, recurring, transfers 120-135 to 27-40; accounts, transactions, calendar, reports 130-150 to 40-55; dashboard 190 to 80-100. Supabase calls per page 17 to 6; auth calls 2 to 0; first-visit HTML (gz) 56 to 30 KB; fonts 355 to 160 KB; JS at load about 60 KB less.

**Not measured or not done:** real latency from Bangladesh and production numbers (the dominant cost for a user is the round trip to the server region, see below), a concurrent load test, cold starts, tablet widths.

**For 10,000 users (recommendations, not done)**
- Region: users are in Bangladesh; Vercel and Supabase are in Seoul. Mumbai (Vercel `bom1`, Supabase `ap-south-1`) should cut roughly 80-120 ms from every request. Move both together (a function in Mumbai talking to a database in Seoul would be slower). Needs a dump and restore with the same rehearsal as the encryption rollout.
- Supabase compute: pick a paid tier with room (Small or Medium) before the user count grows; turn on backups; watch slow queries (`pg_stat_statements`).
- Upstash: now used for visitors who are not signed in, writes and the costly actions only; check the plan against that volume.
- Auth: JWT expiry in Supabase Auth settings sets how long a ban or sign-out can go unnoticed; token refreshes (about one per active user per hour) still reach the auth server.
- A user with tens of thousands of transactions pays the full fetch and decrypt on every cache miss. If that becomes common, keep an encrypted balance snapshot per account instead.
- Deploy order: migration 033 can go before or after the code (without it nothing is cached, nothing breaks).

## Motion, glass look and phone app feel (2026-11-05)

UI only, no migration, no new setting.

- **Motion** (`globals.css`): cards fade up in turn, bars and sparklines grow, rings draw, heatmap and calendar cells pop in, icons lift on hover, bell rings when there is unread. All CSS, all off under `prefers-reduced-motion`; Recharts charts use `usePrefersReducedMotion` + `chartMotion` (`components/charts/chart-parts.tsx`). `app/(app)/template.tsx` fades each page in.
- **Glass look**: the page has a dark-mode indigo glow (`body::before`, kept low on purpose: stronger looked loud). Cards (`[data-slot=card]`, `.panel-surface`, and any `rounded-xl/2xl/3xl bg-card`), dialogs, sheets, menus, popovers are translucent and blurred. Rules are **unlayered** at the end of `globals.css` so they beat the `bg-card`/`bg-popover` utilities; status boxes (`role=status`) and calendar cells (`.pop-in`) are left out on purpose (cost of blur). The dialog footer is almost opaque, because it sits over the scrolling form.
- **Phone shell**: floating glass bottom bar with the raised green "+" (More opens an app-icon grid sheet with a close button). Header: avatar + clock-based greeting on the dashboard (`header-greeting.tsx`, updates every minute from the device hour), back button + page title on every other page (`header-lead.tsx`). The language switcher is hidden on phones: language is a chip choice in Settings, Profile (it applies at once and is also saved to the profile).
- **Chips**: every tab-like filter (period filter, Settings tabs, Reports views, Notifications, transaction type) uses the same chips: glass when idle, solid green when active.
- **Reports**: Total rows in the breakdown, category and account tables; a skeleton that mirrors the page; an export with no rows says so instead of giving a header-only file (CSV had looked "empty" for a period with no transactions).
- Savings accounts show a vault icon (the stored `piggy-bank` name is mapped at display time; no data change). `AppSelect` takes an `icon` prop.
- Traps: after editing `globals.css` run `rm -rf .next` and restart dev (stale CSS otherwise: the glass or glow change looked like it did nothing). `pnpm build` clobbers a running dev server's `.next`.
- Not checked by eye: light mode for the glass cards and modals, the real loading skeletons, a staff account's two-step notice.

## Details modal, avatar, fonts, landing bar (2026-11-06)

UI only, no migration.

- **Transaction details** (`features/transactions/transaction-details.tsx`): one dialog for every transaction list (transactions page, dashboard, account page, calendar day). All fields, the amount on its own line, and the attached receipt shown in place (image as a picture, PDF in a frame fed from a blob; CSP `frame-src` allows `blob:`). Rows on the dashboard, account and calendar are now tappable (`TransactionRow` is a client component; the dialog mounts on first tap).
- **Default avatar** (`components/shared/default-avatar.tsx`): lucide person icon on a green gradient. A male/female choice was tried and removed (no visual difference worth a migration).
- **Fonts:** Anek Bangla is now the text face for both Bangla and English (replaced Hind Siliguri and IBM Plex as primary; Plex stays as a fallback; the Noto digits face is unchanged).
- **Glass popups:** dialogs, sheets, menus, popovers, the dialog footer and status boxes are glass (rules at the end of `globals.css`, unlayered). Menu rows use a white wash on hover and green text for the chosen one.
- **Landing page:** on phones a glass bar with "Create your account" / "Sign in" appears once the hero buttons scroll away (`features/landing/sticky-cta.tsx`).
- Header on phones shows the full name. Not done: a fuller landing redesign, the hero's floating cards on phones (hidden below `sm`).
- Trap again: after editing `globals.css`, `rm -rf .next` and restart dev, or the change looks like it did nothing.

## Split lines with their own account (2026-11-22, branch `feat/split-accounts`)

Each line of a split expense picks its own account: bus fare from Cash, food from bKash, shopping on the card. Migration `20261122000036_split_accounts.sql`; SQL checks in `supabase/tests/split-accounts.test.sql`.

| Piece | Where |
|---|---|
| `transaction_splits.account_id` (nullable, composite FK to accounts, cascade) | migration 036 |
| `transactions.split_account_ids uuid[]` kept by the trigger, GIN index, used by the account filter | migration 036 |
| `replace_transaction_splits` and `restore_backup` carry/remap the line account | migration 036 |
| Deleting an account first deletes the split transactions that have a line on it (trigger `accounts_delete_split_transactions`) | migration 036 |
| `expandByAccount` in `aggregates.ts`: `loadLedgerFrom` turns a multi-account split into one entry per account (same id, that account's lines and sum), so balances, cash flow, per-account reports and the account page chart need no special case | `ledger-core.ts` |
| Form: account select under every line, the single Account field is hidden while splitting | `split-rows.tsx`, `transaction-form-body.tsx` |

Rules and traps:
- The parent row's `account_id` is the first line's account; the lines are the truth. Lines saved before this change have `account_id = null` and fall back to the parent's account.
- `transactionCount` counts distinct ids, because a split paid from two accounts is two ledger entries but one transaction.
- The transaction list filtered by account matches the parent account or any line account, and shows the whole amount, not that account's share. The details dialog lists each line with its account.
- Deploy: apply migration 036, no backfill; the app reads old rows unchanged. Roll back by dropping the trigger, the two columns and restoring the 035 versions of `replace_transaction_splits`, `sync_split_category_ids`, `restore_backup`.
- Browser check 2026-11-22 on the dev server: Transportation 50 Cash + Food 400 bKash + Groceries 200 BRAC saved, three lines with three accounts in the DB, details dialog lists them.

## Split categories (2026-11-19, branch `feat/split-categories`)

One expense can be split across categories (Food 300 + Transport 200 = 500). Migration `20261119000035_transaction_splits.sql`; deploy steps in `docs/deployment/feat-split-categories.md`.

| Piece | Where |
|---|---|
| Table `transaction_splits` (encrypted `amount_enc`, `position`, FK to category, RLS) | migration 035 |
| `transactions.split_category_ids uuid[]` kept by trigger, GIN index, used by the category filter | migration 035 |
| `replace_transaction_splits(p_transaction_id, p_lines)` | migration 035 |
| Backup, restore, seal markers | `restore_backup`, `seal_amounts`, `users_with_unsealed_amounts` replaced in 035 |
| Read path (`splits` in `TX_SELECT`, `plainTransaction`) | `src/lib/data/transactions.ts`, `row-mappers.ts` |
| Category totals (reports, dashboard, budgets, AI) | `categoryTotals` in `aggregates.ts`, lines on `TxP` |
| Export | `report-data-rows.ts`: category cell `Food 300; Transport 200`, summary spreads lines |

Rules: the parent has `category_id = null` and amount = total; 2 to 20 lines; line sum equals the total; expense only; categories must be expense categories and unique within the transaction. A line whose category was deleted keeps its amount and counts as uncategorised (`Uncategorised` in exports).

Traps:
- Restore needs `transactions.id` in the backup file (it maps old ids to new ones to re-attach lines); lines whose transaction has no id are skipped.
- The category filter uses `transactions.split_category_ids`, maintained by the trigger on the lines table, not the parent's `category_id`.
- A save is two calls (transaction write, then `replace_transaction_splits`). If the second fails on an edit, the new total sits with the old lines until the user retries; on a new row the row is deleted.
- `mark_plain_amounts` is gone since migration 031; do not reintroduce plaintext amount columns for lines.
- Browser check done 2026-11-19 against a production build on :3001 with the local DB migrated through 035: Food 300 + Transportation 200 created, list shows "Food & Dining +1", the category filter returns it once for either category, the by-category report shows Food 300 / Transportation 200, the details dialog lists both lines.

## Notes and todos (2026-11-26, branch `feat/notes-todos`)

Design: `docs/superpowers/specs/2026-11-26-notes-todos-design.md`. Plan: `docs/superpowers/plans/2026-11-26-notes-todos.md`. Migrations 038 (tables, RLS, trash purge), 039 (restore, `seal_notes`) and 040 (a restored note keeps its edit date while it is sealed). Apply both to the hosted project with `supabase db push` **before** deploying this code.

- **Notes are encrypted.** `notes.title_enc` and `body_enc` are AES-256-GCM ciphertext written and read by the app (`src/lib/notes-crypto.ts`). The key is derived from `DATA_ENCRYPTION_KEY` with HKDF (label `pursemind notes v1`), so there is no new env variable, and **losing `DATA_ENCRYPTION_KEY` loses the notes** as well as the amounts. Column, row id and owner are bound in as AAD. The plaintext carries an `n:` tag so an empty note still has a ciphertext. A value that does not decrypt throws; `/notes` then shows an error card (checked with a wrong key) and never an empty list that autosave could write over.
- **Search is in memory**: `listNotes` decrypts the user's notes and filters them (`matchesQuery`, case-insensitive, Bangla works). Fine for thousands of notes; revisit past about 5k. No DB text indexes (trap 13, and they could not see ciphertext anyway).
- **Editor**: Tiptap, loaded with `next/dynamic` (`ssr: false`) only on `/notes`. Body is the editor's JSON document. Autosave is debounced 800 ms (`use-autosave.ts`), flushes on blur and on leaving, and compares the document with the last saved JSON so a no-op transaction costs no save. A save sends `version`; a mismatch returns `notes:errors.conflict` and the editor stops autosaving and shows a reload banner. Pin and move to folder bump `updated_at` but not `version`.
- **Trap: node attrs.** ProseMirror builds node attrs without a prototype, and the server-action transport silently dropped them: a ticked checkbox or a heading level was saved without its attrs. The editor now sends `JSON.parse(JSON.stringify(editor.getJSON()))`. Keep that round trip, and keep the schema test that checks attrs survive. Also: ticking a task item does not call Tiptap's `onUpdate`; the editor uses `onTransaction`.
- **Autosave** is `src/features/notes/autosave-core.ts` (plain TypeScript, unit-tested) wrapped by `use-autosave.ts`. A version conflict makes the editor read-only (Reload does a full page reload); a note that no longer exists stops saving; leaving a note with a failing save shows a toast. One note that cannot be opened is skipped and counted ("N notes could not be opened"); if none opens, `/notes` shows the error card.
- **Trash**: delete sets `deleted_at`; `purge_deleted_notes()` (pg_cron `hisabai-purge-deleted-notes`, 03:37 daily) removes notes trashed over 30 days ago. If pg_cron is not available, call it from the worker scheduler.
- **Todos are plain text on purpose** (title, due date, done): the calendar and `syncNotifications` read them on the server and notification bodies are plain text. They are readable in a database dump, unlike notes.
- **Calendar**: open todos put a marker on their day; the day panel lists that day's todos (tick, edit, delete) and adds one with that date. **Notifications**: `syncNotifications` adds `todo_due` for open todos due from today back to 7 days ago (`todoDueWindow`), one per todo and due date (`todo:<id>:<date>`); a ticked, deleted or moved todo stops producing new ones, an existing one stays in the bell. "Today" is Dhaka time (`today(now)` takes a date for tests).
- **Backup and restore**: the file gains `note_folders`, `notes` (plain `title` and `body` text, trashed notes left out) and `todos`; all optional, so older files still restore. `restore_backup` writes note text as markers `plain:<base64url>` (Postgres has no key); the restore job calls `sealNoteMarkers` (`src/lib/data/notes-seal.ts`, which first checks the key opens an already sealed note) right after `sealMarkers`, and the seal sweep does the same through `users_with_unsealed_amounts()`, which now also lists users with note markers.
- **i18n**: namespaces `notes` and `todos` (both added to `CLIENT_NAMESPACES` in `src/app/layout.tsx`, `src/i18n/config.ts` and `scripts/check-i18n.mjs`).
- **Checked**: unit tests (crypto and AAD binding, markers, search, grouping, notification rows, backup shape), SQL tests (`notes.test.sql`, RLS matrix and account deletion extended), browser (create, tick, persist, two-tab conflict, search, folders, pin, trash and restore, todos CRUD, calendar marker and add, notification text, backup download and a full restore round trip, wrong-key error state, 360 px and dark). Not done: a production build was run but the editor chunk size was not measured; the app was not checked in Bangla beyond the strings.
- **Not built (non-goals)**: sharing, attachments, tags, offline editing, AI over notes, recurring or timed todos, notes linked to transactions.


## Debts by person (2026-12-05)

`/debts` shows one row per person instead of one card per loan. No schema change: a person is the loans whose `person_name` matches after trimming, collapsing spaces and lower-casing (`personKey` in `src/features/debts/people.ts`). Balance = lent minus borrowed minus repayments; a person with both kinds nets out. The summary cards use these per-person nets, and so does the dashboard: `summarizeDebts` (in `people.ts`) feeds the debts page, the dashboard debts card (count is people, not loans), net worth, and `listUpcomingDebts` (one row per person, nearest due date); `loadDebtPeople` in `lib/data/debts.ts` builds the people once per request.

- **Add flow** (`entry-form.tsx`): type a name, saved people are suggested; a match joins that person (the stored spelling is kept by `saveDebt`), otherwise a new person is created. Kinds: I gave and I took create a loan (`saveDebt`); They paid me back and I paid them back call `recordPersonPayment`, which splits the amount over that person's open loans of the matching direction, oldest first, and refuses more than is owed before writing anything (a failure part-way leaves earlier parts recorded). The repayment buttons are disabled when the person has no open loan of that kind.
- **History** (`debts-ledger.tsx`): latest 4 records, "Show all" groups by month with each month's net, running balance per record (counted from the first record, so filters never change it), range chips (all time, this week, this month, custom; week is Saturday-first like the calendar). Loan lines keep edit and delete.
- **Known limits:** a loan's date is its `created_at` day (the form has no loan date); renaming a person is not built (edit each loan); all people load at once, no paging; repayments with an account create one adjustment transaction per loan they are split over. Tests: `people.test.ts`.

## Transfers list (2026-12-05)

`/transfers` is a compact list instead of one card per transfer: days with a header (count, moved, fees for that day on the page) and slim rows. Filters (search description, account either side, from/to with the shadcn `DatePicker`, This week / This month chips) and numbered paging (`DataTablePagination`) are all URL params (`transfersSearchSchema`), served by `pageTransfers` and `transferTotals` in `src/lib/data/transfers.ts` (amounts and fees are ciphertext, so only description, account and date filter in the database; the totals decrypt every matching row). The two cards show this month until a filter is set, then the totals of whatever the filters match. A day split by a page boundary shows its header on both pages, with that page's share of the total.

## Todos and notes redesign (2026-12-05)

- **/todos:** progress card (conic ring from the done share, open and overdue counts), quick add with None / Today / Tomorrow chips and a "Pick date" chip that reveals the shadcn `DatePicker`, filter links (`?show=open|done|all`, `todosSearchSchema`), group headings with counts, a relative due chip on each row ("Today", "Tomorrow", "3 days ago", "In 5 days", a date beyond a week; `daysUntil` in `todos-core.ts`), and "Clear done" (`clearDoneTodos`, behind a confirm). The calendar day panel uses the same `TodoRow` and `TodoAdd` (with `fixedDate` there are no chips).
- **/notes:** the three panes stay. The list gets "Pinned" and "Others" headings (only when something is pinned) and a folder tag per note in All notes, the folder column is a card on wide screens, and the editor header has a pin toggle plus a "folder · edited date" line under the title. The editor, autosave and conflict logic are untouched. Migration 041 makes the `notes` update trigger move the edit date only when the title or body ciphertext changes, so pinning, moving, trashing and restoring keep it (covered in `notes.test.sql`).
- Loading skeletons for both pages follow the new layouts.

## Gemini only, saved AI chats (2026-12-05)

- **Gemini only.** The Anthropic SDK and the Claude code path are gone; `src/lib/ai/claude.ts` became `model.ts` (`askClaude` is now `askAi`). `GEMINI_API_KEY` replaces `ANTHROPIC_API_KEY` (still read as a fallback so an existing deployment keeps working; `ANTHROPIC_MODEL` is no longer read). The admin-stored secret keeps its internal name `anthropic_api_key` because the name is part of its ciphertext. The default model is `gemini-3.1-flash-lite`: with the same 19-token prompt `gemini-3.8-flash` took 104 s on this key, `gemini-3.5-flash` 18 s and `gemini-3.1-flash-lite` 5 s. Chat asks for `thinkingLevel: low` on Gemini 3 and later (`thinkingFor`). The Terms, Privacy Policy and landing FAQ now name Google as the AI provider and no longer claim that the data is not used for training: **re-read them (and Google's Gemini API terms for the plan your key is on) before launch.**
- **Saved chats** (`/ai`): migration 042 adds `ai_chats` and `ai_chat_messages` (RLS, titles and messages are AES-256-GCM ciphertext from a key derived from `DATA_ENCRYPTION_KEY`, `src/lib/chat-crypto.ts`; account deletion and chat deletion cascade; `ai-chats.test.sql`). `POST /api/ai/chat` takes `{ chatId?, message }`, builds the history from the saved chat (last 10 messages), and saves question and answer together only after the model answered (`saveExchange`); if saving fails the answer is still shown with a warning. The chat panel (`chat-panel.tsx`) has a list grouped by Today / Yesterday / Previous 7 days / Older, New chat, open, and delete behind a confirm; a bubble is as wide as its text. Chats are not part of the backup file.

## Weekly and monthly summaries (2026-12-05)

- **Rule-based, no AI** (`src/lib/summary/`, `src/lib/data/summary.ts`): the last completed week (Saturday to Friday) and the last calendar month are summarised from the user's own transactions: spent, earned, kept or overspent, savings rate, change against the period before, the three biggest categories with their share, categories that went up (at least +30% and ৳300 for a week, ৳1,000 for a month, never a brand-new category), and up to four tips (`overspent`, `riser`, `concentrated`, `saveMore` to 20% of income with the gap in money, `goal` using a goal's `perMonth`, `good`). Tips are a key plus numbers; the words come from the `ai` translations and amounts are rendered with `withAmounts` as `Amount` components so they stay hidden until tapped. Nothing is stored: a summary is recomputed whenever it is opened. Shown in `SummaryPanel` at the top of `/ai` (works with no AI key; `?summary=month` for the month) and in the dashboard's `summary` widget (`SummaryCard`, customisable like the others).
- **Notifications:** `syncNotifications` adds a `summary` notification per finished week and month (dedupe `summary:<week|month>:<from>`), only when the period had transactions; it links to `/ai#summary`. Bodies hold only the dates (notification bodies are plain text).
- **AI advice on top:** when the assistant is on (admin feature switch and a key), the same sync enqueues an `ai.insight` job with kind `weekly_summary` or `monthly_summary` for a period that has data and no advice yet. The job (`generatePeriodAdvice` in `src/lib/ai/insight.ts`) sends the app's own summary figures (not the raw ledger) to the model, stores the text in `financial_insights` (one row per user, kind and `period_start`), and adds an `ai_summary` notification. It is returned as it is, with no model call, if it already exists. The language is the one in the app's language cookie: the layout passes it to `notifications.sync` as `locale`. The panel also has an "Ask the assistant about this" button for a period that has no advice yet. If the AI is off or fails, the summary and its tips still show.
- **Migration 043:** adds `summary` and `ai_summary` to the notification types and the two new insight kinds with a unique index per period. Tests: `src/lib/summary/summary.test.ts`.
- **Known limits:** a permanent AI refusal for a period is retried at the next sync (every 15 minutes while the user is active). Summaries come up when the user next opens the app; there is no push channel. The week summary has no budget block (budgets are monthly).
- **AI menu item:** `/ai` is only in the sidebar and the mobile More sheet when the assistant can answer (the admin has the AI switch on and a key is set, or the local stub is on); `(app)/layout.tsx` computes `showAi`. The page itself still loads at `/ai`, and the summary links (dashboard card, notifications) point at it, so the weekly and monthly summary stays reachable without a key.
