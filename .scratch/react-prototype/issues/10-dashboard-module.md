# Reports dashboard module

Type: task
Status: resolved
Labels: wayfinder:task
Blocked by: 06

## Question

Port `df-dashboard.html` as `/dashboard`: Season, Team Style, Players, Match Report pages per `DASHBOARD-PLAN.md` §3, reading the shared world — the live/finished collector match appears in the season list with its CV-status badge ("CV ✓" / "CV D+1 pending"). Charts styled to `DESIGN.md` (consult the `dataviz` skill). Resolve the fog item: does the platform module's simple dash view redirect here, embed, or stay?

## Answer

`web/app/dashboard/page.tsx`, all four tabs reading ONLY selectors (`seasonTable`, `seasonTotals`, `teamStyle`, `playerAggs`, `physicalDelta`): Season (tiles, tappable xG-for/against trend SVG, match list with CV ✓ / D+1 pending / ● LIVE badges), Team Style vs league baseline bars, Players (sortable, GK/DF/MF/FW chips, >85% load flags, includes the in-progress match), Match Report (v1/v2 data-status panel, key moments with provenance, CV-vs-Catapult deltas, export stub pointing at the Scout v5 pipeline). Charts hand-rolled SVG styled to DESIGN.md.
