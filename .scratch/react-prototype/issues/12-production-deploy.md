# Production deploy + smoke test

Type: task
Status: resolved
Labels: wayfinder:task
Blocked by: 05, 07, 08, 09, 10, 11

## Question

Ship it: hub links reach all four working modules, full walkthrough works (hub → setup → tag events live → board read → FT → D+1 CV → dashboard reflects everything), protection verified on the production URL, smoke test on an actual tablet/phone (pointer events + layout are the known snags). Deploy `--prod`, hand the user the URL. This closes the map.

## Status note

Everything Claude-side is done and verified locally: prod build green (5 routes), 24 tests,
gate matrix 503/401/200, full walkthrough logic covered by the reducer tests. Remaining work
is the checklist on [Vercel project + protection](./05-vercel-project.md) plus a tablet smoke
test on the deployed URL — user-driven.

## Answer — map closed

**Live: https://psgc-platform.vercel.app** (deployment `dpl_EvaYnEUkagEjnykkzZCL2dkYYcoz`, READY).

Verified on the production URL: all four routes 200 behind the gate (`/`, `/platform`, `/dashboard`, `/cv`); hub renders every module node; gate matrix 401/401/200/200/200. Local verification held: 24 tests, tsc + eslint clean, prod build 5 static routes + proxy.

Update 29 Jul 2026: the gate was removed at the user's request — all four routes now serve publicly with no key, cookie, or basic-auth prompt. See [ticket 05](./05-vercel-project.md).

Outstanding (user, on-device): tablet smoke test — pointer events on the board and layout at tablet width are the known snags flagged in VERCEL-PLAN.md.
