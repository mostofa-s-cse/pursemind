import { env } from "@/lib/env";

/** Content-Security-Policy with a per-request nonce for scripts. */
export function buildCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV === "development";
  const supabase = env().NEXT_PUBLIC_SUPABASE_URL;
  const supabaseWs = supabase.replace(/^http/, "ws");
  const turnstile = "https://challenges.cloudflare.com";

  const directives = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${turnstile}${isDev ? " 'unsafe-eval'" : ""}`,
    // Scripts are strictly nonce-based (that is what stops XSS). Styles allow 'unsafe-inline' because UI
    // libraries (charts, toasts, popovers) inject <style> tags we cannot nonce; CSS-only injection is a far
    // smaller risk than script injection. A nonce here would silently disable 'unsafe-inline', so none is set.
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' blob: data: ${supabase}`,
    `font-src 'self'`,
    `connect-src 'self' ${supabase} ${supabaseWs} ${turnstile}${isDev ? " ws://localhost:* http://localhost:*" : ""}`,
    // blob: is for the receipt preview (a PDF the person attached, read into a blob and shown in a frame).
    `frame-src ${turnstile} blob:`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    ...(isDev ? [] : [`upgrade-insecure-requests`]),
  ];
  return directives.join("; ");
}
