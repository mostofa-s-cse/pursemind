# Session resume (2026-10-28)

A hand-off of the working session so a new one can continue without the chat.

**Claude Code session name:** `hisabai-admin-phase3` (set with `/rename hisabai-admin-phase3` inside the session). Resume with `claude --resume hisabai-admin-phase3`, or by id: `claude --resume 7d7d46b0-ef0a-4a11-b8cb-aace1d3a803e`. If the name is not in the `claude --resume` list, the rename was not run; use the id.
 Read this, then `docs/PROJECT_STATUS.md` (state of the app) and `docs/ADMIN_PLAN.md` (the work in progress). Everything below is in git; the last commit on `main` and `dev` was `c9cd318`.

> **2026-11-05:** money amounts are now encrypted at rest (branch `feat/encrypt-amounts`, plan in `docs/superpowers/plans/`). Read "Encrypted money amounts, phase 1" in `docs/PROJECT_STATUS.md` before touching anything that reads or writes an amount. `.env.local` needs `DATA_ENCRYPTION_KEY`.

> **2026-11-26:** notes and todos are built on branch `feat/notes-todos` (not merged). Read "Notes and todos" at the end of `docs/PROJECT_STATUS.md` before touching `/notes`, `/todos`, the calendar day panel, backup/restore or `syncNotifications`. The owner also asked to apply the `unslop` design skill (plugin `unslop@heydamir`, installed with local scope): only the notes and todos screens were touched; the rest of the app was not audited.

## How to work with the owner

- The owner writes Banglish. Replies are terse, fragment style, no filler; code, commits and security notes are written normally.
- Commits use only the owner's identity: `mostofa-s-cse <98970470+mostofa-s-cse@users.noreply.github.com>` (repo-local git config). No Claude, co-author or bot trailers, and no Claude-named files in the repo.
- Work on `dev`. When a piece is finished: update the docs and the plan checkboxes in the same change, commit, push `dev`, fast-forward `main`, push `main`, then check CI. Keep `main` and `dev` identical at the end.
- Never run `git reset --hard` or a discarding checkout over uncommitted work. History rewrites only in a separate worktree with `--force-with-lease` and a backup tag.
- Security rules: the AI key is server-only; the service-role key never goes into the web app's environment (only the worker and owner-run scripts); never store bank passwords, PINs or OTPs; do not print secrets; every external input goes through zod.
- Kill local servers by PID (`ss -ltnp | grep :3000`), never `pkill -f`/`pgrep -f` with a literal pattern. Remove `.playwright-mcp/` and stray screenshots before committing. Test against `pnpm build && pnpm start`, not `next dev` (the browser tool's log files make dev reload).
- Local test users (local DB only): `iqbal@test.com` / `NewPassw0rd1` (now an admin), `other@test.com` / `Password123`, `sup@test.com` / `Victim12345` (support). Mail goes to Mailpit at `http://127.0.0.1:54324`. All three users and demo data come from `pnpm seed:dev`. The local stack is Colima + Supabase CLI from Homebrew (`colima start`, `supabase start`).

## What happened this session, in order

1. **Account deletion fixed.** Deleting an auth user cascades as `supabase_auth_admin`, which has no privileges on `public`; the balance triggers failed ("Database error deleting user"). Fix: migration 011 made `apply_transaction_balance` and `apply_goal_contribution` `SECURITY DEFINER`. Verified end to end; `account-deletion.test.sql` guards it.
2. **Legal pages** `/terms` and `/privacy` (en/bn, new `legal` namespace), consent line on sign-up, optional `CONTACT_EMAIL`. Plain-language draft: a lawyer must review it before launch.
3. **CI** now runs the SQL contract tests in a `database` job (`scripts/run-sql-tests.sh`, `pnpm test:sql`).
4. **Security finding.** Supabase default grants gave `authenticated`/`anon` TRUNCATE, REFERENCES and TRIGGER (TRUNCATE ignores RLS). Migration 012 revoked them. `rls.test.sql` is a full RLS matrix.
5. **Decision:** auth checks keep `getUser()`, not `getClaims()` (revoked sessions must stop working at once).
6. **Landing page and auth redesign.** Public `/` (dark aurora hero, stats band, bento features, spotlights, language band, security, FAQ, CTA), plus new sign-in/sign-up/forgot/reset look. Pure CSS and inline SVG, display font Plus Jakarta Sans, en/bn (`landing` namespace). Checked desktop, 390 px, light/dark, Bangla. Language is a cookie (`i18next`, 1 year), so it survives reloads.
7. **Admin role** (plan in `docs/ADMIN_PLAN.md`, defaults chosen by the owner's "go"):
   - Phase 1 done: `profiles.role` (user/support/admin), suspension flags, insert-only `admin_audit_log`, `requireSupport()`/`requireAdmin()` (404 for others), `pnpm admin:grant <email>`, `/admin` overview, SQL and unit tests.
   - Phase 2 done: `/admin/users` (search, keyset paging) and `/admin/users/[id]`; suspend/lift, force sign-out, role change, delete user (password re-check; delete queues the worker job). Admins never see financial data. Browser-verified.
   - Phase 3 half done and **paused at the owner's request**: migration 015, cached settings reader, enforcement (sign-up policy and blocklist via a trigger on `auth.users`, feature switches, AI caps and model, site banner, maintenance read-only gate in the proxy). No admin screen yet and the enforcement has not been clicked through in a browser.

## Where things stand

- Branches: `main` = `dev` = `origin` = `c9cd318`. CI was passing on every earlier commit; the run for `c9cd318` was still going when this note was written.
- Checks that pass locally: `tsc`, `lint` (0 errors, 11 warnings), 78 unit tests, 7 SQL test files, i18n check, `next build`.
- Local DB has migrations 001-015 applied. A prod-mode web server may still be running on port 3000 and the worker (`pnpm worker`) on the same machine.

## UI redesign (2026-10-30)

Branch `feat/ui-redesign` was fast-forwarded into `dev` and `main` on 2026-10-30 (`d21aeaf`, CI green). See "UI redesign" and "Security and legal readiness" in `docs/PROJECT_STATUS.md`, and `docs/SECURITY_PLAN.md` for what is left (lawyer review, retention jobs, production keys and monitoring, pen test). The owner is considering a new product name: `hisabai.com` is taken. Admin users list still uses keyset "older users" paging (its RPC has no total count).

## Next steps, in order

1. **Finish admin phase 3** (steps under "Resume here (phase 3)" in `docs/ADMIN_PLAN.md`): `settings-schemas.ts` + tests, `saveSetting` action, `/admin/settings` screen, browser verification of every enforcement path, confirm how GoTrue reports the sign-up trigger's error.
2. **Phase 2 leftover:** admin-sent password-reset / confirmation emails. Needs the `token_hash` email flow first (PKCE links only work in the requesting browser).
3. **Phases 4-5:** ops dashboards (jobs, AI usage, audit viewer), admin MFA, broadcast notifications, analytics, `support` polish, Privacy Policy wording about what admins can see.
4. **Other open items:** money-rules SQL tests, Playwright e2e in CI, k6 load test, alerting/error tracking, a real `ANTHROPIC_API_KEY` run of the AI features, production setup (Supabase cloud, SMTP, Upstash, Turnstile keys, Vercel, worker hosting), account-level language preference.

## Needed from the owner

- The first production admin's email (for `pnpm admin:grant`).
- `ANTHROPIC_API_KEY` for the real AI test; accounts and keys for production setup.
- Lawyer review of the Terms and Privacy Policy before launch; set `CONTACT_EMAIL`.
- GitHub's contributors list still showed `dependabot[bot]` at last check (the commits were rewritten, so this is probably a cache; if it persists it is the merged PRs' `refs/pull/*` refs and needs GitHub Support).
