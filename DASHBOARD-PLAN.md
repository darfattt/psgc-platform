# DF Football Platform — Reports Dashboard Plan

**Companion to `df-dashboard.html` (prototype) · 29 July 2026**
The dashboard is the *management surface* of the DF Football Platform: where the head coach, staff, and management read what the Data Collector + Catapult captured on matchday and what the D+1 CV sequence adds the day after.

## 1. Purpose & audiences

One dashboard, three readers. The **head coach** wants match reports and team-style trends ("are the press numbers holding up?"). **Management** wants the season overview: results vs xG, points trajectory, squad availability. The **performance staff** wants player loads and rotation flags from Catapult. The dashboard never shows raw feeds — only processed, provenance-tagged views.

## 2. Data timeline (governs everything shown)

| When | What arrives | Dashboard effect |
|---|---|---|
| Matchday (near-live) | Data Collector events + Catapult physical | Live tiles, half-time report, load flags |
| Full time | Catapult session sync, analyst dataset closed | Match report v1 (event-based) |
| **D+1 (~24h)** | CV tracking from wide-view video, reconciled events | Match report v2: corrected zones, backfilled events, tracking-derived metrics (tilt, PPDA refinement) |
| Weekly | Aggregation jobs | Season trends, style profile, player per-90s refresh |

Every metric carries a status: which version of the data it reflects. A match card shows "CV ✓" or "CV D+1 pending" — the prototype demonstrates this.

## 3. Pages (as prototyped)

**Season** — W-D-L, goals vs xG for/against, avg possession & PPDA tiles; xG trend chart per matchday (tap → match report); match list with result + CV status badges.

**Team Style** — style metrics vs league average (possession, PPDA, field tilt, shots, xG, high recoveries, crosses, directness); set-piece and game-control tiles; action distribution by third. This page is where the *identity* of the team is monitored over time.

**Players** — sortable season table: minutes, goals, xG, key passes, recoveries, distance/90, sprints/90, average load with rotation flags. Position-group filter chips. Later: tap-through to the Scout v5 player profile (same person, same ID).

**Match Report** — per-match tiles (result, xG, possession, PPDA, tilt), us-vs-them bars, key moments timeline, data-status panel, branded export button (reuses Scout v5 Phase 2.3 export pipeline).

## 4. Build plan

1. **Static v1 (Next.js route in `apps/web`)** — read-only pages over Supabase views (`match_summary`, `player_season_agg`, `team_style_agg`). Recharts styled to DESIGN.md. 1–2 weeks of work once the grains exist.
2. **Matchday mode** — same pages subscribe to Supabase Realtime during a live match; the Season page shows the in-progress match pinned on top. Half-time auto-report (PDF to bench WhatsApp/print) comes here.
3. **D+1 refresh** — when the CV sequence lands, affected match pages flip from "event-based" to "reconciled" and re-render; a diff note shows what CV changed (e.g. "+38 events, 12 zones corrected").
4. **Exports & sharing** — branded match/season PDFs via the v5 export service; shareable read-only links for management.

## 5. Metrics definitions (keep honest)

- Possession here is *tagged-event share* until CV lands, then tracking-based — label which.
- PPDA from Collector events is approximate (defensive actions are undercounted live); CV refines it at D+1.
- xG is the DF model (simple zone+situation based at first) — never mixed with Wyscout/Opta xG without labels; provenance chips stay on every page.

## 6. Integration with Scout v5

Dashboard lives in `apps/web` beside the scouting product, shares auth, DESIGN.md, and the Supabase grains (`team_matches`, `match_events`, `player_physical`). Team-style aggregates feed v5's "team-style fit" scoring (Phase 4) — the same profile used to judge recruits is the one monitored here.
