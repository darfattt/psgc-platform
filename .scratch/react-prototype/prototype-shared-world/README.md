# PROTOTYPE — shared-world data model (throwaway)

**Question:** does one `World` — a season of `Match`es where the live collector match *is* the next
season row, and every dashboard number is *derived* from events + physical samples (never stored) —
survive the full lifecycle `pre → live → fulltime → cv_pending → reconciled` without the modules
stepping on each other? Includes: provenance on every row (`collector`/`catapult`/`cv`), CV
reconciliation that backfills/corrects but never overwrites collector events.

Answers wayfinder ticket [02-shared-world-data-model](../issues/02-shared-world-data-model.md).

**Run:**

```
node .scratch/react-prototype/prototype-shared-world/tui.mjs
```

Drive it: `[k]` kickoff → `[t]` simulate 5 min → `[e]` tag an event yourself → `[f]` full time →
`[c]` run the D+1 CV sequence → flip views `[1]` season `[2]` players `[3]` live match to watch the
same world from each module's angle.

- `types.ts` — the type sketch that would be lifted into `web/lib/types.ts` (documentation, not run)
- `world.mjs` — pure logic: `createWorld(seed)`, `reduce(world, action)`, selectors (the keepable bit)
- `tui.mjs` — throwaway terminal shell
