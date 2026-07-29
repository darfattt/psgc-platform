# Production deploy + smoke test

Type: task
Status: open
Labels: wayfinder:task
Blocked by: 05, 07, 08, 09, 10, 11

## Question

Ship it: hub links reach all four working modules, full walkthrough works (hub → setup → tag events live → board read → FT → D+1 CV → dashboard reflects everything), protection verified on the production URL, smoke test on an actual tablet/phone (pointer events + layout are the known snags). Deploy `--prod`, hand the user the URL. This closes the map.

## Status note

Everything Claude-side is done and verified locally: prod build green (5 routes), 24 tests,
gate matrix 503/401/200, full walkthrough logic covered by the reducer tests. Remaining work
is the checklist on [Vercel project + protection](./05-vercel-project.md) plus a tablet smoke
test on the deployed URL — user-driven.
