/**
 * Access gate (wayfinder ticket 01): Vercel can't protect a production URL on Hobby,
 * so we gate in the framework. Coaches get a one-time secret link
 * `https://<app>/?key=<GATE_SECRET>` (sets a 180-day cookie, then the URL is clean);
 * HTTP basic-auth (any username, password = GATE_SECRET) is the fallback.
 * Rotate access by changing GATE_SECRET in Vercel and redeploying.
 * If GATE_SECRET is unset (local dev), the gate is open.
 */
import { NextRequest, NextResponse } from "next/server";

const COOKIE = "psgc_gate";
const MAX_AGE = 60 * 60 * 24 * 180; // 180 days

function unlock(res: NextResponse, secret: string) {
  res.cookies.set(COOKIE, secret, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  return res;
}

export function proxy(req: NextRequest) {
  const secret = process.env.GATE_SECRET;
  if (!secret) {
    // fail CLOSED in production (ticket 01): a forgotten env var must not publish squad data
    if (process.env.NODE_ENV === "development") return NextResponse.next();
    return new NextResponse("Gate not configured", { status: 503 });
  }

  // 1. already unlocked on this device
  if (req.cookies.get(COOKIE)?.value === secret) return NextResponse.next();

  // 2. secret link: ?key=SECRET → set cookie, strip key from the URL
  const key = req.nextUrl.searchParams.get("key");
  if (key === secret) {
    const clean = req.nextUrl.clone();
    clean.searchParams.delete("key");
    return unlock(NextResponse.redirect(clean), secret);
  }

  // 3. fallback: HTTP basic auth (any username, password = GATE_SECRET)
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Basic ")) {
    try {
      const pass = atob(auth.slice(6)).split(":").slice(1).join(":"); // password may contain ":"
      if (pass === secret) return unlock(NextResponse.next(), secret);
    } catch {
      /* malformed header → prompt again */
    }
  }
  return new NextResponse("PSGC Platform — restricted", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="PSGC Platform"' },
  });
}

export const config = {
  // gate pages only; let Next internals and static assets through
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt).*)"],
};
