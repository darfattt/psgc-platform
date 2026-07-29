# Vercel project + protection

Type: task
Status: open
Labels: wayfinder:task
Blocked by: 01, 04

## Question

Get the app deploying: import the GitHub repo into Vercel (HITL — user's account), root directory `web/`, framework Next.js. Apply the access-protection setup recommended by [Protect the prototype URL on Vercel](./01-protect-prototype-url.md). Verify a preview URL builds and is gated. Every later push then auto-deploys.

## Handoff checklist (everything local is ready — these steps need your accounts)

1. **GitHub** (from ticket 03): create a private repo `psgc-platform` on github.com, then
   `git remote add origin https://github.com/<you>/psgc-platform.git && git push -u origin main`
2. **Vercel**: vercel.com → Add New Project → Import `psgc-platform` → **Root Directory: `web`** → Framework: Next.js → Deploy
3. **Gate**: Project → Settings → Environment Variables → add `GATE_SECRET` (long random string, Production + Preview) → redeploy.
   Without it, production serves 503 (fails closed by design).
4. Share with coaches: `https://<app>.vercel.app/?key=<GATE_SECRET>` — one tap sets a 180-day cookie.
