# PurseMind: system design for scale and security

Status legend: `[x]` done, `[~]` in progress, `[ ]` planned. Keep this file honest; update it in the same commit as the work.

## Goals

- Survive many concurrent users without falling over. Under overload the app slows down gracefully and sheds load; it does not crash.
- One failing dependency (Claude API, Redis, worker) must not take the app down.
- A user can only ever see and change their own data. Abuse (credential stuffing, scraping, cost attacks on the AI) is throttled.
- Targets (to be proven by load test, Phase 4): ~10k users, ~500 concurrent, read p95 < 300 ms, dashboard p95 < 500 ms, 99.9% monthly availability for core reads and writes.

Non-goals for now: multi-region, read replicas, event sourcing. Revisit when a measured bottleneck needs them.

## Target architecture

```
Browser
  │  HTTPS
  ▼
CDN / WAF (Vercel edge or Cloudflare)        bot challenge (Turnstile) on auth forms
  │
  ▼
Next.js app (stateless, horizontally scaled)  proxy.ts: session gate, CSP nonce, per-IP rate limit
  │            │
  │            ├── Redis (Upstash)             rate limit counters, short-lived caches
  │            │
  │            └── enqueue job ──► Queue (pgmq in Postgres)
  ▼                                      │
Supabase Postgres (RLS, pooler, PITR)     ▼
  ▲   pg_cron (schedules)            Worker (Node container, concurrency-limited)
  └───────────────────────────────────── AI insights · exports · restore · recurring · notifications · cleanup
```

Rules of the design:

1. The web tier holds no state. All state is in Postgres or Redis, so adding instances adds capacity.
2. Anything slow, costly or bursty (AI, export, restore, bulk scans) runs as a queued job, never inside a user request.
3. Every external call has a timeout, a retry policy and a fallback.
4. The database enforces correctness (RLS, constraints, triggers, RPCs). The app layer is not trusted to.
5. No request path may do work proportional to the user's total history. Range queries must be bounded by their date window or page size. (Measured, not assumed: see "Measured results".)

## Rate limiting

Backend: Upstash Redis with a sliding window (`@upstash/ratelimit`). If Redis is not configured, development falls back to an in-memory limiter; production logs a loud warning because per-instance memory is not a real limit.

| Tier | Key | Limit | Applies to |
|---|---|---|---|
| `global` | IP | 300 / min | every request through `proxy.ts` |
| `auth` | IP | 20 / 10 min | login and signup submissions |
| `auth-account` | email hash | 8 / 15 min | login attempts for one email (credential stuffing) |
| `write` | user | 120 / min | server actions that mutate data |
| `ai` | user | 15 / hour (+ daily budget) | AI endpoints |
| `export` | user | 20 / hour | CSV, Excel, PDF export |
| `restore` | user | 5 / hour | backup restore |

Responses: HTTP 429 with `Retry-After`. Limiter failure (Redis down) fails open for reads and fails closed for auth, AI, export and restore.

## Security controls

- Perimeter: security headers (CSP with per-request nonce, HSTS, frame, referrer, permissions policies), Turnstile on login and signup.
- AuthN: Supabase Auth with strong password rules, email confirmation in production, "sign out everywhere", TOTP MFA (planned).
- AuthZ: RLS on every table, composite foreign keys for tenant isolation, table grants only to `authenticated`.
- Input: zod on every server action and route, body size caps, same-origin check on state-changing API routes, idempotency keys on money writes so double-clicks and retries never duplicate.
- Data: only the last 4 digits of account numbers are stored; receipts are private storage with signed URLs; backups exclude secrets.
- Audit: tamper-resistant `audit_log` written through a security-definer function with an event allowlist (login, password change, export, restore, backup download, sign out all).
- Supply chain: Dependabot, `pnpm audit` and secret scanning in CI.
- Secrets: server-only env vars; the service role key is used only by the worker, never by the web app.

Threats considered: credential stuffing, account enumeration, IDOR (mitigated by RLS + composite FKs), CSRF on route handlers, XSS (CSP, no raw HTML rendering), cost abuse of the AI (per-user budget + queue concurrency), large-payload DoS, formula injection in CSV (handled), malicious uploads (known gap: content sniffing is limited to bucket MIME rules until the worker validates file bytes).

## Data and performance

- Aggregates (cashflow, category and account totals, trend) run straight on `transactions` using a covering index (`transactions_user_date_cover_idx`) for index-only scans. Summary tables were evaluated and deferred (see below).
- Net worth and balance history derive from `accounts.current_balance` minus the recent window, so cost no longer grows with total history. They rely on the invariant `current_balance = opening_balance + sum(signed_amount)`, which triggers maintain; `supabase/bench/drift.sql` verifies it (must return no rows).
- Transactions list uses keyset (cursor) pagination: cost depends on page size, not depth, and no exact `count` is taken.
- Idempotency: `client_request_id` unique per user on transactions and transfers.
- `pg_stat_statements` enabled. Supabase transaction pooler and PITR backups in production.

### Measured results (2026-10-28)

Method: `supabase/bench/` seeds 300 tenants, ~990k transactions, plus one 103k-row outlier; queries run as an authenticated user with RLS on, 20 iterations each, local Docker Postgres (12 cores, indicative only).

Typical tenant (~3.3k rows): every dashboard and report query is under 3 ms except net worth (8.7 ms).

Heavy tenant (103k rows), before and after migration 005:

| Query | Before | After |
|---|---|---|
| net worth, 12 months | 281 ms | 17 ms |
| balance history, 60 days | 10 ms | 1.8 ms |
| trend, 6 months | 16 ms | 10 ms |
| year by month | 25 ms | 16 ms |
| 5 years by month | 100 ms | 68 ms |
| category totals, 1 year | 18 ms | 9.6 ms |
| list with exact count | 10 ms | 4.7 ms (and keyset removes the count) |
| list at offset 3000 | 37 ms | 0.4 ms (keyset: flat at any depth) |
| month cashflow / categories / accounts | 1.4-2.3 ms | 0.9-1.7 ms |

Covering index cost: 109 MB per million rows, about 1% slower inserts (20k rows: 2.19 s vs 2.16 s).

Concurrency (pgbench, one dashboard's read queries per "transaction", random tenants, RLS on): about 2,100 loads/s at 10 clients (4.8 ms) and about 2,000 loads/s at 50 clients (25 ms), 0 failures. 500 concurrent users loading a page every 10 s is about 50 loads/s, so roughly 40x headroom here; scale expectations down proportionally for a 2-core managed instance (still several times over). The container stops at about 90 connections, which is why production must use the Supabase pooler.

Page render (production build, user with 30k transactions): 118-158 ms median for every page, flat across page types. That floor is the shell (auth round trip plus the layout's recurring/notification work), not the page's own queries. It is Phase 3's target.

Findings that changed the plan:
- Summary tables are not justified at these sizes: a month query on 100k rows already takes 1.4 ms. Revisit if a real user's long-range report exceeds about 200 ms p95; the daily summary design is sketched below.
- Trigram indexes for search were built and then removed: under row-level security the planner will not use them, because `ILIKE` is not leakproof and RLS evaluates its policy first (as superuser the index took search from 78 ms to 2.4 ms). If search becomes hot, use a `security definer` RPC that filters `user_id = auth.uid()` explicitly.
- A CTE referenced once inside a per-row subquery gets inlined and re-run per row (net worth took 178 ms until marked `MATERIALIZED`). Check plans for repeated subqueries.
- My first parity check failed because the benchmark data had stale balances (bulk load with the balance trigger off). The rewrites were then verified against an independent calculation from raw rows: zero mismatches.

Deferred design (only if needed): `daily_totals(user_id, day, account_id, category_id, kind, total, tx_count)` maintained by the existing transaction trigger, read by the range aggregates.

## Queue and workers

- Queue: Supabase Queues (pgmq). Schedules: pg_cron. Worker: one Node service (container) consuming with a fixed concurrency.
- `jobs` table mirrors state (`queued`, `running`, `succeeded`, `failed`) so the UI can poll and show progress and errors.
- Delivery is at-least-once, so every job is idempotent. Retries use exponential backoff; poison jobs go to a dead-letter queue and raise an alert.
- Load shedding: when the queue is deeper than a threshold, enqueue endpoints answer 503 with `Retry-After` instead of piling up.

Job catalogue:

| Job | Trigger | Notes |
|---|---|---|
| `recurring.tick` | cron every 10 min | creates due recurring transactions for all users, in batches |
| `notifications.sync` | cron every 15 min | budget, bill, debt and goal alerts |
| `ai.insight` | user request | per-user daily token budget; reuse result if the data hash is unchanged |
| `export.report` | user request | streams to Storage, returns a signed URL |
| `restore.backup` | user request | runs the atomic restore function, then notifies |
| `cleanup` | cron daily | old rate-limit rows, finished jobs, orphan receipts |

## Observability and operations

Structured logs with request ids, error tracking, queue depth and job latency alerts, `/api/health`, uptime checks, slow query review. CI runs lint, typecheck, build, i18n check, SQL tests (money rules and RLS isolation matrix) and end-to-end tests. A k6 load test is the acceptance gate for the targets above. A runbook covers common incidents.

## Decisions

| Decision | Choice | Why | Revisit when |
|---|---|---|---|
| Hosting | Vercel + Supabase cloud, Singapore region | closest region to Bangladesh, minimal ops | cost or compliance needs change |
| Rate limit store | Upstash Redis | serverless-friendly HTTP, atomic sliding window | request volume makes Redis cost matter |
| Queue | `jobs` table (`SKIP LOCKED`) + Node worker | job status must be readable by users, enqueue is transactional, caps and dedupe are plain constraints; pgmq would still need a status table | sustained throughput beyond what Postgres comfortably queues (it did 32k jobs/s of claim+complete in a local race) |
| Aggregation | query `transactions` with a covering index (summary tables deferred) | measured: 1.4 ms for a month on 100k rows; summary tables add write amplification and drift risk | a real user's long-range report exceeds ~200 ms p95 |
| Auth check | `getUser()` on every request, not `getClaims()` | local JWT verification would keep revoked sessions (sign out everywhere, deleted account) valid until expiry, about an hour | revocation moves to short-lived tokens or a denylist |
| Pagination | keyset cursor, no exact count | flat cost at any depth, verified identical order to SQL | never for infinite lists |

## Delivery plan and status

### Phase 1: security and rate limiting (done, 2026-10-28)
- [x] Tiered rate limiter (`src/lib/security/rate-limit.ts`): Upstash Redis sliding window, in-memory fallback for dev. Global per-IP and per-user write limits run in `src/proxy.ts`; login also limits per account; AI, export and restore limit per user.
- [x] Security headers in `next.config.ts` (HSTS, nosniff, frame, referrer, permissions, COOP) and a per-request CSP in `src/proxy.ts` (`src/lib/security/csp.ts`).
- [x] Same-origin (Origin header) check on state-changing route handlers (`src/lib/security/origin.ts`).
- [x] Cloudflare Turnstile on login and signup, enforced only when `TURNSTILE_SECRET_KEY` is set.
- [x] `audit_log` table, written only through `write_audit()`; shown in Settings > Security.
- [x] Idempotency: `client_request_id` on transactions and transfers (unique per user); `create_transfer` is replay-safe.
- [x] Password rules (8+, upper, lower, digit) in zod and Supabase config; "sign out of all devices".
- [x] CI workflow (lint, typecheck, i18n check, build, `pnpm audit`) and Dependabot.
- [x] `/api/health` for uptime checks.

Verified: 20 login POSTs pass then 429 with `Retry-After`; CSP produces zero violations in dev and production builds; three replays of one transfer request change balances once; users cannot insert, update or delete audit rows or invent event types; Turnstile widget loads under the CSP and verification works against Cloudflare's test keys.

Known gaps carried forward: production needs real Upstash credentials (without them the limiter is per-instance memory); TOTP MFA is not built; uploaded receipt bytes are not content-sniffed (bucket MIME/size rules only); the old `check_rate_limit` SQL function and `rate_limits` table are now unused and should be dropped in a later migration; `style-src` allows `'unsafe-inline'` because UI libraries inject unnonced `<style>` tags (scripts stay strictly nonce-based).

### Phase 2: database scale (done, 2026-10-28)
- [x] Benchmark harness in `supabase/bench/` (seed, queries, pgbench script, drift check, cleanup)
- [x] Measured 1M rows, a 103k-row heavy tenant and 50 concurrent tenants (results above)
- [x] Covering index; `net_worth_by_month` and `account_balance_history` rewritten (verified identical results)
- [x] Keyset pagination for transactions (verified: no duplicates or gaps across date, amount, ascending and filtered walks; same order as SQL under heavy date ties; malformed cursors ignored)
- [x] Removed the dead DB rate limiter; `pg_stat_statements` on
- [x] Summary tables evaluated and deliberately deferred (data above); dashboard RPC consolidation not needed (queries already run in parallel; DB time is a few ms)
- Known: sorting by amount on very large histories sorts the user's rows (about 390 ms at 30k rows in dev); add an `(user_id, amount)` index if it becomes common.

### Phase 3: queue and workers (done on branch `dev`, 2026-10-28; alerting still open)
- [x] `jobs` table queue (not pgmq, see decisions), claim with `FOR UPDATE SKIP LOCKED`, leases, heartbeats, retries with backoff, dead-letter shape, lease reaper
- [x] Worker service (`worker/`): concurrency limit, per-job timeout, lease-lost abort, graceful drain on SIGTERM, structured logs, per-user session pool
- [x] Load shedding (`overloaded` at 2000 queued) and per-user caps (2 per type, 6 total)
- [x] Recurring transactions on `pg_cron` every 10 min (`process_recurring_all`); creating a rule still backfills immediately
- [x] Notifications moved to the `notifications.sync` job; a page load asks for one at most every 15 min and does not wait
- [x] `ai.insight` as a job: `POST /api/ai/insights` returns 202 and a job id, the worker calls Claude, the UI polls `GET /api/jobs/:id` (status, result, vetted error codes only; double clicks dedupe to one job). The interactive chat stays in-request on purpose (short, low effort, user is waiting on it).
- [x] Queue depth in `/api/health`: `degraded` when the oldest runnable job has waited over 5 minutes (stalled worker), 503 only when the database is down
- [x] `export.report` as a job: `POST /api/export` returns 202; the worker builds CSV/Excel/PDF as the user and stores it in the private `exports` bucket; `GET /api/jobs/:id/download` redirects to a 60 s signed URL for the owner only. The old synchronous `GET /api/export` is removed.
- [x] `restore.backup` as a job: the route validates the file with zod, parks the validated copy in the private `imports` bucket and enqueues; the worker re-validates and runs the atomic restore function as the user, then deletes the file.
- [x] Housekeeping: the worker deletes files older than 24 h from `exports` and `imports` every hour (`pnpm worker:cleanup` runs it once); receipts are never touched.
- [ ] Alerting on queue depth / failed jobs (needs a monitoring destination; `/api/health` already exposes the numbers)

Verified end to end: all three export formats come back with correct MIME types and magic bytes through signed URLs (and from a browser click); a backup round-trips through the queue with identical balances, the import file is deleted and the audit trail records it; cleanup removed exactly the 2 backdated files and kept 4 fresh ones; `supabase/tests/storage.test.sql` (7 checks) proves users cannot read or write each other's folders and anonymous users see nothing.

Findings:
- Dedupe returned the in-flight job even when the new request differed (another date range, another backup file), which would have handed a user someone else's result. `enqueueJob` now compares payloads: identical request returns the same job, a different one gets `429 busy`; the route also deletes the file it uploaded when the enqueue is refused, so refused restores leave no orphan.
- Supabase Storage blocks raw SQL deletes on `storage.objects` (a built-in protection); cleanup therefore uses the Storage API with the service role, limited to the two transient buckets.
- A skipped test is not a passing test: a unit test silently skipped because its module imported `server-only`; the pure function now lives in its own module and the suite runs 58 tests with 0 skipped.

Measured: 5,000 jobs raced by 30 clients were each delivered exactly once (0 redeliveries, about 6,400 claim+complete batches/s). A job whose worker died is reaped and finished by another worker (attempt 2). 100 jobs for two tenants at worker concurrency 4 finish in about 1 s (about 100 jobs/s, avg 24 ms) with 0 failures. Contract tests: `supabase/tests/queue.test.sql` (37 checks).

Findings:
- The auth server keeps one pending sign-in token per user, so minting sessions for the same user in parallel made jobs steal each other's token (random retries, 2.3 jobs/s). The `SessionPool` serializes creation per user, shares one session across that user's concurrent jobs, and revokes it after 60 s idle: 2.3 to about 100 jobs/s and no failures. A minted access token stays valid until it expires even after sign-out, so the worker keeps tokens in memory only.
- The worker acts as the job's owner (minted session + RLS), never with the service role against tables, so existing data functions stay safe. The service role has execute-only access to the queue functions and no table grants.
- Page render did not drop much after removing the layout's recurring/notification work (small account: about 105-110 ms). What remains is two auth round trips (proxy and layout) plus the shell's four queries. Next candidate: verify the JWT locally with `getClaims()` (works without a network call on projects using asymmetric signing keys, the default for new Supabase projects) so the layout does not call the auth server again.

### Account lifecycle (done, 2026-10-28)

Password reset (single-use emailed link, rate tier `passwordReset` 3/hour, `next` redirect validated), email confirmation on, self-service deletion (password re-check, `account.delete` job: worker removes the user's files from the receipts/exports/imports buckets, then deletes the auth user and every table cascades, including `audit_log`). The cascade runs as `supabase_auth_admin`, so the balance triggers are `SECURITY DEFINER` with `search_path = ''` (migration 011). Public `/terms` and `/privacy` (en/bn) cover AI processing (Anthropic), providers and cookies; they are a draft for legal review.

### Phase 4: observability, tests, load
- [ ] Logging, error tracking, health check, alerts
- [x] SQL contract tests (queue, storage, account deletion) run in CI (`database` job, 2026-10-28)
- [x] RLS matrix test (`rls.test.sql`): every owned table, user B vs user A, anon, plus privilege guards (2026-10-28)
- [ ] SQL tests for the money rules and Playwright flows in CI
- [ ] k6 load test against the targets, tune, record results here

### Phase 5: production
- [ ] Supabase project, migrations, auth settings, email provider
- [ ] Vercel deploy, worker deploy, secrets, runbook

### Phase 6: admin role (phases 1-2 done, phase 3 paused half way)
Role-based admin surface for users, platform settings and operations, with admins kept away from users' financial data. Plan, rules and checklist: `docs/ADMIN_PLAN.md`.
