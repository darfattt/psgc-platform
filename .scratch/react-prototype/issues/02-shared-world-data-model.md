# Shared-world data model

Type: prototype
Status: resolved
Labels: wayfinder:prototype

## Question

How do the four modules share one simulated world? Concretely: what are the core types (`Match`, `MatchEvent`, `Player`, `Shape`, `PhysicalSample`, season aggregates) and store slices, and what is the **match lifecycle** — pre → live → full-time → D+1 CV processed — that the season sim, the live collector match, and the CV module all hang off?

Key tensions to resolve against the HTML sources:

- The dashboard generates a whole season; the platform simulates one live match. Does the live match *become* the season's latest matchday row at full time?
- CV "processing" flips a match from event-based to reconciled (`DASHBOARD-PLAN.md` §2) — where does that status live and what changes (backfilled events, corrected zones)?
- Provenance tags (`collector` / `catapult` / `cv`) on every event/sample — carry them in the types from day one (guardrail in `CLAUDE.md`).

Resolve via `/prototype`: a rough `types.ts` + `store.ts` sketch and a lifecycle diagram to react to with the user. The accepted sketch becomes the spec for the port ticket.

## Answer

Accepted as prototyped (user reaction: "let's implement", 29 Jul 2026). The model:

1. The live collector match **is** the next season row — one `season: Match[]`, one lifecycle `scheduled → pre → live → fulltime → cv_pending → cv_processing → reconciled`; dashboard badges are status reads.
2. The dashboard owns no data — `seasonTable`/`playerAggs`/`teamStyle` are pure selectors over events + physical; the sim generates full event sets for past matchdays so aggregates genuinely add up.
3. CV never deletes: collector events get `confirmed`/`zone_corrected` (original in `zoneOrig`)/`rejected`-but-kept; CV-only events are `backfilled` with `source:"cv"`; match summary is recomputed (v1 at FT, v2 after reconciliation).
4. Physical per-source buckets (`physical[shirt].catapult` / `.cv`) — the CV-vs-Catapult delta falls out for free; aggregates prefer `cv` once landed.
5. Board ink (shapes, dragged positions) is a UI slice, not part of `World`.

Asset: [prototype-shared-world/](../prototype-shared-world/) — `types.ts` (the spec for `web/lib/types.ts`), `world.mjs` (validated reducer + selectors, lifts into `web/lib/`), `tui.mjs` (throwaway shell). Headless smoke run confirmed lifecycle, guards, summary v1→v2 drift, ±6% physical delta.
