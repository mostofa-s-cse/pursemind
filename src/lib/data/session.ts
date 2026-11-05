import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type AuthUser, getAuthUser } from "@/lib/supabase/claims";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

type UserContext = { supabase: SupabaseClient<Database>; user: AuthUser };
const injected = new AsyncLocalStorage<UserContext>();

/**
 * Run `fn` as a specific user without a browser session. Used by the background worker, which supplies a
 * client authenticated as the job's owner, so every data function below keeps relying on row level security.
 * Never pass a service-role client here: those bypass RLS and the data functions do not filter by user.
 */
export const runAsUser = <T>(ctx: UserContext, fn: () => Promise<T>): Promise<T> => injected.run(ctx, fn);

/**
 * One auth check per request; the proxy already gates routes, this guards data access. The token is verified locally
 * (see getAuthUser), so a page view does not ask the auth server who is signed in.
 */
export const requireUser = cache(async (): Promise<UserContext> => {
  const ctx = injected.getStore();
  if (ctx) return ctx;

  const supabase = await createClient();
  const { user } = await getAuthUser(supabase);
  if (!user) {
    // Loaded lazily: next/navigation needs the client React build, which the background worker (plain Node) never has.
    const { redirect } = await import("next/navigation");
    redirect("/login");
  }
  return { supabase, user: user! };
});

export const getProfile = cache(async () => {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  return data;
});
