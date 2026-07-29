// PROTOTYPE SKETCH — the shape that would become web/lib/types.ts.
// Not compiled here; world.mjs implements it in plain JS.

/** Who produced a row. Never mixed silently (CLAUDE.md guardrail). `sim` marks generated demo data. */
export type Provenance = "collector" | "catapult" | "cv" | "sim";

/**
 * One lifecycle, owned by the Match — every module reads it, only the reducer moves it:
 *
 *   scheduled → pre → live → fulltime → cv_pending → cv_processing → reconciled
 *      (fixture) (setup) (collector) (dataset closed)  (D+1 queue)     (CV landed)
 *
 * Dashboard's "CV ✓ / CV D+1 pending" badge = status >= reconciled / fulltime..cv_processing.
 */
export type MatchStatus =
  | "scheduled" | "pre" | "live" | "fulltime"
  | "cv_pending" | "cv_processing" | "reconciled";

export type Team = "us" | "them";
export type Zone = number; // 1..18 — 3 cols × 6 rows from own goal, attacking up (df-platform.html)

export interface Player {
  n: number;              // shirt number = identity within squad
  name: string;
  pos: string;            // GK RB CB LB DM CM AM RW ST LW …
  starter: boolean;
}

/** Reconciliation verdict stamped by the D+1 CV pass. Collector rows are corrected, never deleted. */
export type EventStatus =
  | "raw"             // as tagged / auto-detected, pre-reconciliation
  | "confirmed"       // CV agreed
  | "zone_corrected"  // CV moved the zone; original kept in `zoneOrig`
  | "backfilled"      // CV-only event the analyst missed (source === "cv")
  | "rejected";       // CV found no evidence (kept, flagged — audit trail)

export interface MatchEvent {
  id: string;
  matchId: string;
  tSec: number;           // match clock
  min: number;
  team: Team;
  player?: number;        // shirt; undefined for `them` (opp players tracked coarsely)
  action: string;         // from the match's actionSet
  zone: Zone;
  zoneOrig?: Zone;        // set when status === "zone_corrected"
  xg?: number;            // only Shot-like actions; PSGC model, never Wyscout/Opta
  goal?: boolean;
  source: Provenance;     // collector | cv (catapult never makes events)
  status: EventStatus;
}

/** Per-player physical numbers, one bucket per source so catapult vs cv stay comparable. */
export interface PhysicalAgg {
  distKm: number;
  sprints: number;
  topSpeed: number;       // km/h
  load: number;           // 0..100
}

/** Computed, never stored as truth — recomputed at FT and again after reconciliation. */
export interface MatchSummary {
  gf: number; ga: number;
  xg: number; xga: number;
  poss: number;           // % — tagged-event share until CV lands (DASHBOARD-PLAN §5)
  shots: number; shotsA: number;
  ppda: number;
  tilt: number;           // field tilt %
}

export interface Reconciliation {
  matched: number; zoneCorrected: number; backfilled: number; rejected: number;
}

export interface Match {
  id: string;
  md: number;             // matchday
  opp: string;
  ha: "H" | "A";
  status: MatchStatus;
  lineup: { formation: string; starters: number[] };
  actionSet: string[];
  clockSec: number;
  events: MatchEvent[];   // ALL events, every source — filter by `source`/`status` to view
  physical: Record<number, Partial<Record<"catapult" | "cv", PhysicalAgg>>>;
  summary?: MatchSummary; // present from fulltime onward
  reconciliation?: Reconciliation; // present from reconciled onward
}

/** The one world all four modules read. Everything below `season` is derived by selectors. */
export interface World {
  squad: Player[];
  season: Match[];        // played + (at most one) live + scheduled, ordered by md
  liveMatchId: string | null;
  // board annotations (shapes, position overrides) live in a separate UI slice —
  // they are coaching ink on top of the world, not part of it.
}

// ——— Selectors (pure, in lib/selectors.ts) — the dashboard/CV modules own NO data: ———
// seasonTable(world)  -> dashboard Season rows incl. cv badge     (replaces MATCHES const)
// playerAggs(world)   -> dashboard Players rows from events+phys  (replaces PLAYERS const)
// teamStyle(world)    -> style metrics vs league baseline          (replaces STYLE const)
// matchSummary(match) -> report tiles; recomputed post-reconciliation
// physicalDelta(match)-> cv vs catapult % per player (CV-MODELLING-PLAN §4.2)
