# Protect the prototype URL on Vercel

Type: research
Status: resolved
Labels: wayfinder:research

## Question

Squad data shouldn't be public, but Vercel's password Deployment Protection is a paid feature. What is the cheapest workable way to gate the PSGC Platform prototype on the **Hobby (free) tier**, given the audience is a handful of coaches opening it on tablets?

Evaluate against Vercel's current docs/pricing:

1. Vercel Authentication (free?) — does it cover production or only preview deployments, and can coaches without Vercel accounts get in?
2. Sharing preview-deployment URLs only (protected) and never promoting to a public production URL.
3. Next.js middleware HTTP basic-auth (roll our own, free) — friction on tablets?
4. Anything newer (shareable links, Trusted IPs tiering, etc.).

Answer should recommend one option with the concrete setup steps, so the Vercel-project ticket can apply it directly.

## Answer

Recommendation: Roll your own gate in Next.js middleware on the free production URL — a secret-link (`?key=...`) that sets a long-lived cookie, with HTTP basic-auth as fallback — because on Hobby, Vercel's own protection can never cover the production domain and coaches have no Vercel accounts.

*Researched 2026-07-29 against vercel.com and nextjs.org docs only.*

### Option comparison

| Option | Plan availability | Covers production? | Visitor UX (coach on a tablet, no Vercel account) |
| --- | --- | --- | --- |
| 1. Vercel Authentication | All plans, but on Hobby only with **Standard Protection** scope (previews + deployment URLs); the **All Deployments** scope that protects production domains requires Pro/Enterprise | **No on Hobby** — "your production domain remains publicly accessible. To protect production domains, you need a Pro or Enterprise plan" ([docs](https://vercel.com/docs/deployment-protection)) | Bad. Visitors "encounter a Vercel login redirect"; access is for logged-in team/project members, granted Vercel users, or Shareable Link holders ([docs](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication)). Hobby allows only **one external user per account** via access requests (same doc). |
| 2. Protected preview URLs only, never a public production URL | Vercel Authentication on previews works on Hobby ([docs](https://vercel.com/docs/deployment-protection)) | N/A (production never used) | Poor long-term. Preview URLs persist "for as long as your set deployment retention policy allows" and the branch URL (`<project>-git-<branch>-<scope>.vercel.app`) always shows the latest push ([docs](https://vercel.com/docs/deployments/generated-urls)) — but coaches still can't log in, so you'd depend on Shareable Links, and "Developers on the hobby plan can only create one shareable link in total per account" ([docs](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/sharable-links)). Leaving previews *unprotected* instead is just obscurity: generated URLs are "publicly accessible by default" ([docs](https://vercel.com/docs/deployments/generated-urls)). |
| 3. Next.js middleware gate (roll-your-own) | Free, any plan, framework-level | **Yes** — runs "on the server before a request is completed", before routes render ([Next.js docs](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)) | Best available. With the secret-link variant below: coach taps one URL once, a cookie is set, no prompt again for months. Plain basic-auth alone works but tablet browsers show a native login dialog and may re-prompt per session. |
| 4a. Password Protection | "Available on the Enterprise plan, or as a paid add-on for Pro plans" — the Advanced Deployment Protection add-on is **$150/month** on Pro ([docs](https://vercel.com/docs/deployment-protection)) | Yes (with paid scope) | Great UX (enter password once per deployment, cookie persists — [docs](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/password-protection)) but far too expensive for a prototype. |
| 4b. Shareable Links | Listed as a Pro-plan Deployment Protection feature ([Hobby plan docs](https://vercel.com/docs/plans/hobby)); Hobby personal accounts get exactly **one** link total ([docs](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/sharable-links)) | Links can target production domains (Member/Admin role required) | No Vercel account needed — access "through a query string parameter" — but the one-link Hobby cap and per-deployment sharing make it fragile as the sole mechanism. |
| 4c. Trusted IPs | "Available on the Enterprise plan" only ([docs](https://vercel.com/docs/deployment-protection)) | Yes (only option for "Only Production Deployments" scope) | N/A — not on Hobby, and coach tablets won't have stable IPs anyway. |
| 4d. Protection Bypass for Automation | Available per-project (secrets auto-set as `VERCEL_AUTOMATION_BYPASS_SECRET`) | Bypasses protection, doesn't add it | Designed for CI/webhooks (`x-vercel-protection-bypass` header/query param; `x-vercel-set-bypass-cookie=true` sets a browser cookie — [docs](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation)). Irrelevant on Hobby since production is never protected in the first place. |
| 4e. Passport (new, 2026) | "Beta. Available on the Enterprise plan" — visitors authenticate through your own identity provider ([docs](https://vercel.com/docs/deployment-protection)) | Yes | Not on Hobby; noted for completeness. |

**Bottom line:** every Vercel-native way to protect a *production* URL is Pro ($150/mo add-on for password) or Enterprise. On Hobby the only free protectable surface is previews, and preview access requires Vercel accounts or a single shareable link. So the middleware gate (option 3) is the only free path that covers a stable production URL with coach-friendly UX.

### Recommended setup (middleware secret-link + cookie, basic-auth fallback)

1. Set the secret. Dashboard: Project → Settings → Environment Variables → add `GATE_SECRET` (Production + Preview), or CLI: `vercel env add GATE_SECRET`. Redeploy afterwards.
2. Add the file below at the project root (same level as `app/`, or inside `src/`). On **Next.js ≤15** name it `middleware.ts` with `export function middleware(...)`; on **Next.js 16+** the convention is renamed to `proxy.ts` / `export function proxy(...)` ([Next.js docs](https://nextjs.org/docs/app/api-reference/file-conventions/proxy) — codemod: `npx @next/codemod@canary middleware-to-proxy .`).
3. Send each coach the one-time link `https://<your-app>.vercel.app/?key=<GATE_SECRET>` (e.g. via WhatsApp). First tap sets a 180-day cookie and cleans the URL; they can then bookmark/home-screen the plain URL. Rotate access by changing `GATE_SECRET` and redeploying.

```ts
// middleware.ts  (Next.js ≤15; rename file + function to `proxy` on Next 16+)
import { NextRequest, NextResponse } from 'next/server';

const COOKIE = 'psgc_gate';
const MAX_AGE = 60 * 60 * 24 * 180; // 180 days

function unlock(res: NextResponse, secret: string) {
  res.cookies.set(COOKIE, secret, {
    httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: MAX_AGE,
  });
  return res;
}

export function middleware(req: NextRequest) {
  const secret = process.env.GATE_SECRET;
  if (!secret) return new NextResponse('Gate not configured', { status: 500 });

  // 1. Already unlocked on this device
  if (req.cookies.get(COOKIE)?.value === secret) return NextResponse.next();

  // 2. Secret link: https://app.vercel.app/?key=SECRET  -> set cookie, strip key
  const key = req.nextUrl.searchParams.get('key');
  if (key === secret) {
    const clean = req.nextUrl.clone();
    clean.searchParams.delete('key');
    return unlock(NextResponse.redirect(clean), secret);
  }

  // 3. Fallback: HTTP basic auth (any username, password = GATE_SECRET)
  const auth = req.headers.get('authorization');
  if (auth?.startsWith('Basic ')) {
    const pass = atob(auth.slice(6)).split(':').slice(1).join(':');
    if (pass === secret) return unlock(NextResponse.next(), secret);
  }

  return new NextResponse('Authentication required', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="PSGC Prototype"' },
  });
}

export const config = {
  // Protect everything except Next.js build assets. Note: /api and /public
  // files ARE matched (deliberately) so squad data stays behind the gate.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt).*)'],
};
```

Caveats (from the [Next.js proxy/middleware docs](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)):

- Without a `matcher`, middleware runs on every request including `_next/static`; the negative-lookahead pattern above is the documented way to exclude build assets. Excluded JS/CSS chunks are publicly fetchable — keep squad data in pages/API routes (protected), never in `public/` files you exclude from the matcher.
- Middleware does **not** run on `output: 'export'` static exports — the prototype must deploy as a normal (server) Next.js app on Vercel.
- Server Functions are POSTs to the page's route, so the matcher above covers them; still validate auth inside any sensitive Server Function per the Next.js data-security guidance.
- Secret-in-cookie comparison is fine for a prototype gate; this is access control for a handful of coaches, not user auth.
- One Vercel-side caveat: the Hobby plan is restricted to non-commercial, personal use ([fair use, Hobby plan docs](https://vercel.com/docs/plans/hobby)) — fine for a prototype, revisit if the club product goes real.

Optional belt-and-braces: additionally enable Vercel Authentication with Standard Protection (free on Hobby, Project → Settings → Deployment Protection) so preview deployments are locked to your Vercel account while coaches use only the middleware-gated production URL.
