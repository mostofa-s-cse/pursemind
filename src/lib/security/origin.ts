import { NextResponse } from "next/server";

/**
 * CSRF defence for state-changing route handlers: the Origin header (sent by browsers on every
 * cross-site and same-site POST) must match this host. Server Actions get an equivalent check from Next.
 */
export function assertSameOrigin(request: Request): NextResponse | null {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  try {
    if (new URL(origin).host !== host) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  return null;
}
