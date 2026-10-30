import "server-only";
import { cache } from "react";
import { getProfile, requireUser } from "./session";

/** Seconds a signed picture URL stays valid. The page is rendered again on every visit, so a new one is made then. */
const TTL = 3600;

/**
 * The signed-in user's profile picture as a short-lived signed URL, or null when they have none (or it cannot be read).
 * The bucket is private; the signed URL is the only way the browser can load the image. Cached per request.
 */
export const getAvatarUrl = cache(async (): Promise<string | null> => {
  const profile = await getProfile();
  if (!profile?.avatar_path) return null;
  const { supabase } = await requireUser();
  const { data } = await supabase.storage.from("avatars").createSignedUrl(profile.avatar_path, TTL);
  return data?.signedUrl ?? null;
});
