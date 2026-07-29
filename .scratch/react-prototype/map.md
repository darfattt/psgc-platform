# Map: PSGC Platform — React prototype to Vercel

Labels: wayfinder:map
Status: **closed — destination reached 29 Jul 2026**

**Live: https://psgc-platform.vercel.app** · repo: https://github.com/darfattt/psgc-platform · every push to `main` auto-deploys.

## Destination

A deployed Next.js app — **"PSGC Platform"** — at a protected Vercel URL. Landing page `/` is the architecture diagram as a hub: every node clickable, module nodes routing into four working modules (platform setup/collector/board/dash/post, full reports dashboard, CV modelling) that share **one simulated data world**. Parity with the four HTML prototypes, styled per `DESIGN.md`. Done = the URL exists and a coach can walk hub → tag a match → see it in the dashboard → watch D+1 CV land.

## Notes

- **Execution override:** this map carries the build, not just the decisions — build tickets run to the deployed URL.
- **Naming:** product name and title are **"PSGC Platform"** everywhere. Not "DF Football Platform", not "NEAR". (Settled during charting, 29 Jul 2026.)
- Charting decisions (settled with the user, no tickets): scope = VERCEL-PLAN Phase 1 + arch hub; **all four** prototypes port as modules; code lives in `web/` inside this repo → GitHub `psgc-platform` → Vercel (root directory `web/`); all arch nodes clickable (non-module nodes open info panels); modules share one sim world.
- Specs: the HTML files are behavior spec — *copy behavior, not code* (`CLAUDE.md`). Port maps in `VERCEL-PLAN.md`; dashboard pages in `DASHBOARD-PLAN.md`; CV tabs in `CV-MODELLING-PLAN.md`.
- Stack: Next.js 16 · React 19 · TypeScript · Tailwind v4 · Zustand. `DESIGN.md` is binding — tokens by name, no ad-hoc colors/shadows.
- Skills to consult: `/prototype` (data-model ticket), `/tdd` (sim/insights modules), `vercel:deploy` + `vercel:nextjs` (deploy tickets).

## Decisions so far

<!-- one line per closed ticket: gist + link -->

- [Shared-world data model](issues/02-shared-world-data-model.md) — accepted: live match = next season row on one lifecycle (pre→live→FT→cv_pending→reconciled); dashboard is pure selectors over events+physical (owns no data); CV corrects/backfills/never deletes; physical bucketed per source; board ink stays a UI slice. Validated prototype in `prototype-shared-world/`.
- [Protect the prototype URL on Vercel](issues/01-protect-prototype-url.md) — roll our own middleware gate on the free production URL: secret-link (`?key=…`) sets a 180-day cookie, basic-auth fallback; on Hobby, Vercel-native protection can never cover production and coaches have no Vercel accounts. Implemented as `web/proxy.ts` (Next 16 convention), verified 401/200 end-to-end.
- [Git init + GitHub repo](issues/03-git-and-github.md) — repo initialized on `main`, `.scratch/` tracked; GitHub push is a user checklist (`gh` not installed).
- [Scaffold the Next.js app in web/](issues/04-scaffold-nextjs-app.md) — Next 16.2.12 / React 19 / TS / Tailwind v4 (pnpm); DESIGN.md tokens as the Tailwind theme; Inter; builds clean.
- [Port the shared world](issues/06-port-shared-world.md) — `lib/{types,sim,selectors,insights,store,tracking}.ts`; 24 vitest tests: lifecycle, guards, speech, CV-reconciliation invariants, tracking determinism.
- [Architecture hub landing page](issues/07-architecture-hub.md) — three-lane clickable diagram at `/`; info panels for non-module nodes. Nav chrome = slim sticky top bar (fog resolved).
- [Platform module](issues/08-platform-module.md) — phase-gated views, <2s tagging, simulated speech, per-event undo, auto-FT at 90'. Bench dash stays beside `/dashboard` (fog resolved).
- [Tactical board](issues/09-tactical-board.md) — pointer-event draw layer, tools/colors/undo, player drag as UI ink, rule-based board read.
- [Reports dashboard](issues/10-dashboard-module.md) — four tabs, selector-only data, CV badges live-flip; hand-rolled SVG charts per DESIGN.md.
- [CV modelling module](issues/11-cv-modelling-module.md) — pipeline + Run-D+1 (mutates shared world), grains, heat + physical validation, frame inspector. D+1 demo = button-triggered (fog resolved).
- [Vercel project + protection](issues/05-vercel-project.md) — GitHub + Vercel wired, Root Directory `web` (CLI default `.` would break git builds), git connected for auto-deploy. Gate since removed — the app is public (see the ticket).
- [Production deploy + smoke test](issues/12-production-deploy.md) — live at https://psgc-platform.vercel.app; all four modules 200 on the real URL; now public (gate removed). Tablet smoke test is the one user-side leftover.

## Not yet specified

_(empty — all fog graduated and resolved; only the two HITL Vercel tickets remain on the frontier)_

## Out of scope

Ruled out with the user at charting (later phases of `VERCEL-PLAN.md` / `DF-RESEARCH.md`):

- PWA / offline-first install
- Real Web Speech API (simulated speech stays)
- AI serverless route (Groq/Gemini) — rule-based board read stays
- Supabase, auth, Realtime, Catapult adapter
- Merge into the Scout v5 monorepo
- Tablet gesture hardening (pinch/zoom, palm rejection, pressure pen)
- Board PNG export, demo-mode toggle (Phase 2 items)
