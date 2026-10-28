// Owner-run: give a user a role (default admin) or take it away. This is the only way to create the first admin.
//   pnpm admin:grant someone@example.com            -> admin
//   pnpm admin:grant someone@example.com --support  -> support
//   pnpm admin:grant someone@example.com --revoke   -> back to a regular user
// Needs SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SUPABASE_URL (from .env.local). Never put the service key in the web app.
import { createClient } from "@supabase/supabase-js";

const [email, ...flags] = process.argv.slice(2).filter((a) => a !== "--");
const role = flags.includes("--revoke") ? "user" : flags.includes("--support") ? "support" : "admin";

if (!email || email.startsWith("--") || !email.includes("@")) {
  console.error("usage: pnpm admin:grant <email> [--support | --revoke]");
  process.exit(2);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (see .env.local).");
  process.exit(2);
}

const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const { data, error } = await admin.rpc("admin_grant_cli", { p_email: email, p_role: role });
if (error) {
  console.error(`failed: ${error.message}`);
  process.exit(1);
}
console.log(`${email} is now ${role} (user ${data}).`);
