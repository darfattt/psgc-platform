# Port the shared world (types, sim, store)

Type: task
Status: resolved
Labels: wayfinder:task
Blocked by: 02, 04

## Question

Implement the accepted data-model sketch: `lib/types.ts`, `lib/sim.ts` (port of `df-platform.html`'s `SQUAD`/`FORMATIONS`/`FORM_COORDS`/`autoEvent`/`tick` generator + the dashboard's season generator, unified), `lib/store.ts` (Zustand slices per the sketch), `lib/insights.ts` (rule-based reads). Unit tests on sim + insights (`/tdd`): deterministic seeds, lifecycle transitions pre→live→FT→D+1, provenance tags present on every event.
