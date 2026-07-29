/**
 * PSGC Platform — shared-world types.
 * Spec: .scratch/react-prototype/prototype-shared-world/types.ts (accepted wayfinder ticket 02).
 * Provenance is never mixed silently: collector ≠ catapult ≠ cv (CLAUDE.md guardrail).
 */

/** Who produced a row. `sim` marks generated demo data standing in for a real feed. */
export type Provenance = "collector" | "catapult" | "cv" | "sim";

/** How a collector event physically arrived. */
export type CollectorVia = "tablet" | "speech" | "auto";

/**
 * One lifecycle, owned by the Match — every module reads it, only the reducer moves it:
 * scheduled → pre → live → fulltime → cv_pending → cv_processing → reconciled
 */
export type MatchStatus =
  | "scheduled"
  | "pre"
  | "live"
  | "fulltime"
  | "cv_pending"
  | "cv_processing"
  | "reconciled";

export type TeamSide = "us" | "them";

/** 1..18 — 3 cols × 6 rows from own goal, attacking up (vertical pitch, 68×105 m). */
export type Zone = number;

export interface Player {
  n: number; // shirt number = identity within squad
  name: string;
  pos: string;
  starter: boolean;
}

/** Reconciliation verdict stamped by the D+1 CV pass. Collector rows are corrected, never deleted. */
export type EventStatus =
  | "raw"
  | "confirmed"
  | "zone_corrected"
  | "backfilled"
  | "rejected";

export interface MatchEvent {
  id: string;
  matchId: string;
  tSec: number;
  min: number;
  team: TeamSide;
  /** Shirt number. Opponent players are tracked coarsely (their shirt numbers only). */
  player?: number;
  action: string;
  zone: Zone;
  /** Original zone, kept when status === "zone_corrected". */
  zoneOrig?: Zone;
  /** PSGC's own xG model — never Wyscout/Opta (provenance guardrail). Shot-like actions only. */
  xg?: number;
  goal?: boolean;
  source: Provenance; // collector | cv (catapult never makes events)
  via?: CollectorVia; // collector events only
  status: EventStatus;
}

/** Per-player physical aggregates, one bucket per source so catapult vs cv stay comparable. */
export interface PhysicalAgg {
  distKm: number;
  sprints: number;
  topSpeed: number; // km/h
  load: number; // 0..100
}

export type PhysicalBySource = Partial<Record<"catapult" | "cv", PhysicalAgg>>;

/** Computed, never stored as truth — recomputed at FT (v1) and after reconciliation (v2). */
export interface MatchSummary {
  gf: number;
  ga: number;
  xg: number;
  xga: number;
  poss: number; // %
  shots: number;
  shotsA: number;
  ppda: number;
  tilt: number; // field tilt %
}

export interface Reconciliation {
  matched: number;
  zoneCorrected: number;
  backfilled: number;
  rejected: number;
}

export interface Lineup {
  formation: string;
  starters: number[];
}

export interface Match {
  id: string;
  md: number;
  opp: string;
  ha: "H" | "A";
  status: MatchStatus;
  lineup: Lineup;
  actionSet: string[];
  clockSec: number;
  half: 1 | 2;
  /** Possession estimate, drifts during live play (tagged-event share until CV). */
  possUs: number;
  score: [number, number];
  /** ALL events, every source — filter by `source`/`status` to view. */
  events: MatchEvent[];
  physical: Record<number, PhysicalBySource>;
  summary?: MatchSummary; // present from fulltime onward
  reconciliation?: Reconciliation; // present from reconciled onward
}

/** The one world all four modules read. Board ink is a UI slice, NOT part of the world. */
export interface World {
  squad: Player[];
  season: Match[]; // played + (at most one) live + scheduled, ordered by md
  liveMatchId: string | null;
  /** Monotonic sequence for event ids + per-action rng seeding — keeps reduce() deterministic. */
  seq: number;
}

/* ——— Board ink (UI slice, lives in the store beside the world) ——— */

export type BoardTool = "select" | "move" | "pen" | "arrow" | "zone";

export type Shape =
  | { type: "pen"; color: string; points: [number, number][] }
  | { type: "arrow"; color: string; x1: number; y1: number; x2: number; y2: number }
  | { type: "zone"; color: string; z: Zone };

export interface InsightCard {
  kind: "" | "good" | "warn";
  tag: string;
  txt: string;
}
