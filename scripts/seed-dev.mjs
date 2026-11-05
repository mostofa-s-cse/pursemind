// Local only: creates the test users (confirmed, with passwords), gives them their roles, then loads demo data from
// scripts/seed-dev.sql into the local database container. Safe to re-run: existing users and data are left alone.
//   pnpm seed:dev
// Refuses to run against anything but a local Supabase. Needs SUPABASE_SERVICE_ROLE_KEY in .env.local.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (see .env.local).");
  process.exit(2);
}
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
  console.error(`refusing to seed ${url}: this script is for the local database only.`);
  process.exit(2);
}

const USERS = [
  { email: "iqbal@test.com", password: "NewPassw0rd1", name: "Iqbal Hossain", role: "admin" },
  { email: "sup@test.com", password: "Victim12345", name: "Support Desk", role: "support" },
  { email: "other@test.com", password: "Password123", name: "Other User", role: null },
];

const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

for (const u of USERS) {
  const { error } = await admin.auth.admin.createUser({ email: u.email, password: u.password, email_confirm: true, user_metadata: { full_name: u.name } });
  if (error && !/already/i.test(error.message)) {
    console.error(`${u.email}: ${error.message}`);
    process.exit(1);
  }
  console.log(`${u.email}: ${error ? "exists" : "created"}`);
  if (u.role) {
    const { error: roleError } = await admin.rpc("admin_grant_cli", { p_email: u.email, p_role: u.role });
    if (roleError) console.error(`${u.email}: could not set role: ${roleError.message}`);
  }
}

execFileSync("docker", ["exec", "-i", "supabase_db_hisabai", "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-q"], {
  input: readFileSync(new URL("./seed-dev.sql", import.meta.url)),
  stdio: ["pipe", "inherit", "inherit"],
});
console.log("demo data loaded; encrypting the amounts...");
// The SQL above leaves 'plain:<paisa>' markers (Postgres has no key); the backfill replaces each with ciphertext.
execFileSync("pnpm", ["encrypt:backfill"], { stdio: "inherit" });
console.log("done.");
