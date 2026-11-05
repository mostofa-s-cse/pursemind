# Rolling out encrypted amounts on a database with real data

Applies to the hosted Supabase project that has real users. Background: "Encrypted money amounts, phase 1" in
`docs/PROJECT_STATUS.md`. Read the whole page before starting. Do the **rehearsal** first.

## Why the order matters

- Migrations 027 to 030 only *add* things and keep every plaintext column. The old app keeps working on reads
  after them, as long as nobody writes (027 removes the balance trigger, so a write would leave a stale balance).
  That is why the window runs in **maintenance mode** (read-only).
- Migration 031 drops the plaintext columns. It is the **point of no return**. It refuses to run while any amount is
  not yet encrypted.
- `supabase db push` applies every pending migration in order, so 031 must not be in the folder until you want it.
- Losing `DATA_ENCRYPTION_KEY` loses every amount. Store it in two places before anything else.

## 0. Rehearse on a copy (do not skip)

1. Dump production (`supabase db dump --db-url <session pooler url> -f prod.sql`, or `pg_dump`), restore it into a
   local Supabase (`supabase db reset`, then load the dump) or a throwaway Supabase project.
2. Run steps 1 to 7 below against that copy with a throwaway key. Check that `encrypt:verify` reports 0 mismatches
   and that you can open the app against it and see the same balances.
3. Note how long the backfill took; production will take about as long.

Anything that goes wrong here costs nothing. Anything that goes wrong in production costs data.

## 1. Before the window

- [ ] A recent Supabase backup exists and you know how to restore it. Also take your own `pg_dump` and keep it
      somewhere safe (it holds plaintext amounts: treat it like the database).
- [ ] Generate the key: `openssl rand -base64 32`. Save it in a password manager **and** one more place. Never paste it
      into chat, tickets or a repo.
- [ ] Vercel, Project Settings, Environment Variables, **Production**: add `DATA_ENCRYPTION_KEY` (do not redeploy yet).
      Without it every request that touches amounts fails after the deploy.
- [ ] The worker host (if you have one) gets the same `DATA_ENCRYPTION_KEY`. Production has no worker yet (see "Worker"
      below); without it recurring transactions are only posted when a user saves a rule.
- [ ] Take the plaintext snapshot of balances (read-only; this file contains amounts, keep it on your machine and delete it
      at the end):

```bash
psql "<session pooler url>" -At -F, \
  -c "copy (select a.id, a.current_balance, (select count(*) from public.transactions t where t.account_id = a.id) from public.accounts a order by a.id) to stdout with csv" \
  | (echo "account_id,balance,tx_count"; cat) > snapshot.csv
psql "<session pooler url>" -At -c "select distinct user_id from public.accounts" > user-ids.txt
wc -l snapshot.csv user-ids.txt   # both must be more than 1 line
```

- [ ] Tell users there will be a short read-only period.

## 2. The window

1. **Maintenance mode on** (admin screen, Settings, Maintenance). Signed-in users can look, not change. Confirm that a
   non-admin write is refused.
2. Make sure `supabase/migrations/` does **not** contain `20261105000031_drop_plain_amounts.sql` while you push
   (move it to another folder; put it back for step 8).
3. Apply the migrations:
   ```bash
   supabase db push --db-url "<session pooler url>" --yes
   ```
   This applies 027 to 030 (anything older that is still pending goes first). 027 also unschedules the old
   `hisabai-recurring-tick` job. Check: every transaction now has a `plain:` marker (`select count(*) from public.transactions where amount_enc not like 'plain:%'` is 0;
   029 converted the plaintext rows) and `select count(*) from cron.job where jobname = 'hisabai-recurring-tick'` is 0.
4. **Encrypt the existing rows.** Run from your machine with the production values in the shell (they override
   `.env.local`; read the four values before you press Enter, a wrong URL here would encrypt the wrong database):
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=... \
   SUPABASE_SERVICE_ROLE_KEY=... DATA_ENCRYPTION_KEY=... \
   pnpm encrypt:backfill
   ```
   It marks every plaintext amount, then seals each user's rows as that user (the same sign-in the worker uses; it
   signs out only its own token afterwards). It is safe to re-run. It must end with `"usersStillUnsealed":0` and
   `"failed":0`. If the key does not match amounts that are already sealed it stops and writes nothing.
5. **Verify.** Same four values:
   ```bash
   ... pnpm encrypt:verify snapshot.csv user-ids.txt
   ```
   It decrypts every account as its owner and compares balance (to the paisa) and transaction count with the snapshot.
   It must end with `"mismatches":0`. **Any mismatch: stop.** Nothing has been dropped yet; see "If something is wrong".
6. Spot check in the database: `select left(amount_enc, 3), count(*) from public.transactions group by 1` shows only `v1.`;
   no `plain:`.
7. Remove old plaintext from notification bodies (bill reminders used to store the amount):
   ```sql
   update public.notifications set body = (body::jsonb - 'amount')::text where type = 'bill_due' and body like '%amount%';
   ```
8. **Deploy the new app.** Merge `feat/encrypt-amounts` into `main` (production builds from `main`), wait until the Vercel
   deployment is Ready. The old app keeps serving reads until then. Open the site as an admin (admins can write in
   maintenance mode): check the dashboard, accounts, reports, add a transaction, make a transfer with a fee, save a
   recurring rule, download a backup. Compare the totals with `snapshot.csv`.
9. Host the worker, or decide on the fallback (see "Worker").
10. **Maintenance mode off.** Watch Vercel logs and `/api/health` for a day.

## 3. Later: the point of no return

After a few days with no problems, and with the backup from step 1 still kept:

1. Put `20261105000031_drop_plain_amounts.sql` back and `supabase db push`. It refuses if anything is unencrypted.
2. `VACUUM FULL public.transactions, public.transfers, public.recurring_transactions, public.accounts;`
   (locks the tables briefly; do it in a quiet hour). Dropping a column does not erase the old values from disk until then.
3. Plaintext also stays in Supabase's earlier backups and in your own `pg_dump` and `snapshot.csv`. Delete the dump and the
   snapshot when you are done; the Supabase backups age out on their own schedule. Until they do, a leak of an *old* backup
   still shows the old amounts.

## If something is wrong

- **Before step 8 (before the new app is live):** nothing was dropped except the balance trigger and the old cron job.
  The plaintext columns, the old SQL and the old app are intact. Turn maintenance off only after restoring the
  trigger and the job, or restore the backup from step 1 (simplest and safest).
- **After step 8, before 031:** the new app only writes `_enc`; the plaintext columns still hold the old amounts, so no
  data is lost. Fix forward, or restore the backup and redeploy the previous commit (you will lose writes made since).
- **After 031:** the only way back is the backup plus the key.
- **Lost key:** there is no recovery. That is the point of encryption.

## Worker

Recurring transactions used to be posted by pg_cron inside Postgres, which cannot work without the key. They are now
posted by the worker code (`worker/recurring-sweep.ts`) and right after a user saves a rule. Production has no worker
host; instead the same job code runs inside Vercel functions (see "Jobs without a worker host" in
`docs/PROJECT_STATUS.md`): right after an export, restore or AI request, and once a day from `/api/cron/jobs`.
Set `CRON_SECRET` in Vercel, Production, for that daily run. Missed recurring occurrences are caught up later with their original dates.

## What users and admins will notice

- Bill reminders no longer show the amount.
- Support and admin users cannot see amounts (they could not before either: the admin screens never showed them).
- Sorting by amount and large reports are done in the app, so they are a little slower for users with very many rows.
