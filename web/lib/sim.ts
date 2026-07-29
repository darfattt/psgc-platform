/**
 * PSGC Platform — the shared-world simulator + reducer.
 * Behavior ported from df-platform.html (the interaction spec — copy behavior, not code).
 * Pure: no React, no DOM, no store imports. Validated by lib/__tests__/sim.test.ts.
 */
import type {
  Match,
  MatchEvent,
  MatchStatus,
  Player,
  TeamSide,
  World,
  Zone,
} from "./types";

/* ——— squad & config (df-platform.html) ——— */

export const SQUAD: Player[] = [
  { n: 1, name: "Rendy", pos: "GK", starter: true },
  { n: 2, name: "Asnawi", pos: "RB", starter: true },
  { n: 5, name: "Rizky", pos: "CB", starter: true },
  { n: 4, name: "Fachri", pos: "CB", starter: true },
  { n: 3, name: "Pratama", pos: "LB", starter: true },
  { n: 6, name: "Marc", pos: "DM", starter: true },
  { n: 8, name: "Ricky", pos: "CM", starter: true },
  { n: 10, name: "Ezra", pos: "AM", starter: true },
  { n: 7, name: "Saddil", pos: "RW", starter: true },
  { n: 9, name: "Dimas", pos: "ST", starter: true },
  { n: 11, name: "Egy", pos: "LW", starter: true },
  { n: 12, name: "Adi", pos: "GK", starter: false },
  { n: 14, name: "Beckham", pos: "CM", starter: false },
  { n: 16, name: "Hokky", pos: "ST", starter: false },
  { n: 17, name: "Witan", pos: "RW", starter: false },
  { n: 19, name: "Rachmat", pos: "CB", starter: false },
  { n: 20, name: "Arkhan", pos: "DM", starter: false },
  { n: 22, name: "Ronaldo K.", pos: "LB", starter: false },
];

/** [x, y] slots for the XI in squad order (GK,RB,CB,CB,LB,DM,CM,AM,RW,ST,LW). Pitch 68×105, attacking up. */
export const FORM_COORDS: Record<string, [number, number][]> = {
  "4-3-3": [[34, 99], [58, 81], [44, 85], [24, 85], [10, 81], [34, 66], [48, 56], [20, 56], [56, 30], [34, 22], [12, 30]],
  "4-2-3-1": [[34, 99], [58, 81], [44, 85], [24, 85], [10, 81], [42, 66], [26, 66], [34, 44], [56, 38], [34, 20], [12, 38]],
  "3-5-2": [[34, 99], [52, 84], [34, 86], [16, 84], [62, 58], [44, 60], [24, 60], [6, 58], [34, 42], [42, 22], [26, 22]],
};

export const DEFAULT_ACTIONS = ["Shot", "Key Pass", "Cross", "Dribble", "Tackle", "Interception", "Recovery", "Press", "Loss", "Foul", "Clearance", "Save"];
export const EXTRA_ACTIONS = ["Long Ball Trap", "Press Trigger", "2nd Ball Win", "Switch Play"];
export const TEAM_NAME = "PSGC";
export const OPP_PLAYERS = [70, 77, 80, 88, 90, 99];

export const FIXTURES: [string, "H" | "A"][] = [
  ["Bali Utd", "H"],
  ["Persija", "A"],
  ["Arema", "H"],
  ["PSM", "A"],
  ["Persebaya", "H"],
  ["Garuda Utd", "H"], // md6 — the live one
  ["Persita", "A"],
];

/* ——— zones: 18, 3 cols × 6 rows, numbered from own goal, attacking up ——— */

export const zoneCol = (z: Zone) => (z - 1) % 3; // 0=left 1=center 2=right
export const zoneRow = (z: Zone) => Math.floor((z - 1) / 3); // 0 own .. 5 final
export function zoneRect(z: Zone) {
  const row = zoneRow(z), col = zoneCol(z);
  return { x: col * (68 / 3), y: 105 - (row + 1) * (105 / 6), w: 68 / 3, h: 105 / 6 };
}
export function zoneAt(x: number, y: number): Zone {
  const col = Math.min(2, Math.max(0, Math.floor(x / (68 / 3))));
  const rowTop = Math.min(5, Math.max(0, Math.floor(y / (105 / 6))));
  return (5 - rowTop) * 3 + col + 1;
}
export const chan = (x: number) => (x < 68 / 3 ? "left" : x < (68 * 2) / 3 ? "center" : "right");

/* ——— deterministic rng ——— */

export function makeRng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

/* ——— internals ——— */

type Rng = () => number;

const round1 = (x: number) => Math.round(x * 10) / 10;
const round2 = (x: number) => Math.round(x * 100) / 100;

function pushEvent(w: World, m: Match, ev: Omit<MatchEvent, "id">): MatchEvent {
  const full: MatchEvent = { ...ev, id: `ev${++w.seq}` };
  m.events.push(full);
  return full;
}

/** Port of autoEvent(): "them" gets entries + shots toward our goal, "us" gets zone-biased actions. */
function autoEvent(w: World, m: Match, rng: Rng) {
  const them = rng() < 0.52;
  if (them) {
    const acts = ["Entry Left", "Entry Right", "Entry Center", "Shot", "Cross", "Foul", "Loss"];
    const a = acts[Math.floor(rng() * acts.length)];
    let z: Zone = 1 + Math.floor(rng() * 18);
    if (a.startsWith("Entry")) z = [4, 6, 5][["Entry Left", "Entry Right", "Entry Center"].indexOf(a)];
    const ev = pushEvent(w, m, {
      matchId: m.id, tSec: m.clockSec, min: Math.floor(m.clockSec / 60),
      team: "them", player: OPP_PLAYERS[Math.floor(rng() * OPP_PLAYERS.length)],
      action: a, zone: z, source: "collector", via: "auto", status: "raw",
    });
    if (a === "Shot") {
      ev.xg = round2(0.03 + rng() * 0.4);
      if (rng() < ev.xg * 0.8) { ev.goal = true; m.score = [m.score[0], m.score[1] + 1]; }
    }
  } else {
    const xi = m.lineup.starters;
    const p = xi[1 + Math.floor(rng() * (xi.length - 1))]; // outfield
    const acts = ["Recovery", "Press", "Key Pass", "Cross", "Dribble", "Loss", "Shot", "Interception"];
    const a = acts[Math.floor(rng() * acts.length)];
    const zBias: Record<string, [number, number]> = {
      Recovery: [4, 9], Press: [7, 12], "Key Pass": [10, 15], Cross: [13, 18],
      Dribble: [7, 15], Loss: [7, 15], Shot: [13, 18], Interception: [4, 9],
    };
    const [lo, hi] = zBias[a] ?? [1, 18];
    const ev = pushEvent(w, m, {
      matchId: m.id, tSec: m.clockSec, min: Math.floor(m.clockSec / 60),
      team: "us", player: p, action: a, zone: lo + Math.floor(rng() * (hi - lo + 1)),
      source: "collector", via: "auto", status: "raw",
    });
    if (a === "Shot") {
      ev.xg = round2(0.03 + rng() * 0.45);
      if (rng() < ev.xg * 0.9) { ev.goal = true; m.score = [m.score[0] + 1, m.score[1]]; }
    }
  }
}

/** One 30-second slice of live play: possession drift, physical accrual, maybe an auto event. */
function liveSlice(w: World, m: Match, rng: Rng) {
  m.clockSec += 30;
  if (m.clockSec >= 45 * 60 && m.half === 1) m.half = 2;
  const d = (rng() - 0.48) * 1.2;
  m.possUs = Math.min(70, Math.max(30, m.possUs + d));
  for (const n of m.lineup.starters) {
    const pos = SQUAD.find((p) => p.n === n)?.pos ?? "CM";
    const buckets = (m.physical[n] ??= {});
    const c = (buckets.catapult ??= { distKm: 0, sprints: 0, topSpeed: 28 + rng() * 6, load: 35 + rng() * 20 });
    c.distKm += (0.05 + rng() * 0.06) * (pos === "GK" ? 0.35 : 1);
    if (rng() < 0.06 && pos !== "GK") { c.sprints++; c.topSpeed = Math.max(c.topSpeed, 28 + rng() * 7); }
    c.load = Math.min(100, c.load + rng() * 0.5 * (pos === "GK" ? 0.3 : 1));
  }
  if (rng() < 0.38) autoEvent(w, m, rng);
}

/** Summary v1/v2 — ALWAYS derived from events + possession, never hand-stored. */
export function computeSummary(m: Match) {
  const live = m.events.filter((e) => e.status !== "rejected");
  const us = live.filter((e) => e.team === "us");
  const them = live.filter((e) => e.team === "them");
  const shotsU = us.filter((e) => e.action === "Shot");
  const shotsT = them.filter((e) => e.action === "Shot");
  const oppNonDef = them.filter((e) => !["Tackle", "Interception", "Recovery", "Press", "Clearance"].includes(e.action)).length;
  const defActs = us.filter((e) => ["Tackle", "Interception", "Recovery", "Press"].includes(e.action)).length;
  return {
    gf: m.score[0],
    ga: m.score[1],
    xg: round1(shotsU.reduce((s, e) => s + (e.xg ?? 0), 0)),
    xga: round1(shotsT.reduce((s, e) => s + (e.xg ?? 0.15), 0)),
    poss: Math.round(m.possUs),
    shots: shotsU.length,
    shotsA: shotsT.length,
    ppda: defActs ? round1(oppNonDef / defActs) : 99,
    tilt: us.length ? Math.round((us.filter((e) => zoneRow(e.zone) >= 3).length / us.length) * 100) : 50,
  };
}

/** D+1 CV sequence: confirm / zone-correct / reject / backfill / derive — never delete collector rows. */
function runCvOn(w: World, m: Match, rng: Rng) {
  m.status = "cv_processing";
  const rec = { matched: 0, zoneCorrected: 0, backfilled: 0, rejected: 0 };
  for (const e of m.events.filter((e) => e.source === "collector")) {
    const r = rng();
    if (r < 0.72) { e.status = "confirmed"; rec.matched++; }
    else if (r < 0.9) {
      e.zoneOrig = e.zone;
      e.zone = Math.max(1, Math.min(18, e.zone + (rng() < 0.5 ? -1 : 1)));
      e.status = "zone_corrected";
      rec.zoneCorrected++;
    } else if (r < 0.97) { e.status = "confirmed"; rec.matched++; }
    else { e.status = "rejected"; rec.rejected++; }
  }
  const extra = 6 + Math.floor(rng() * 10);
  for (let i = 0; i < extra; i++) {
    const team: TeamSide = rng() < 0.55 ? "us" : "them";
    pushEvent(w, m, {
      matchId: m.id, tSec: Math.floor(rng() * 90 * 60), min: 0,
      team,
      player: team === "us" ? m.lineup.starters[Math.floor(rng() * m.lineup.starters.length)] : OPP_PLAYERS[Math.floor(rng() * OPP_PLAYERS.length)],
      action: ["Recovery", "Press", "Loss", "Clearance", "Cross"][Math.floor(rng() * 5)],
      zone: 1 + Math.floor(rng() * 18),
      source: "cv", status: "backfilled",
    });
    rec.backfilled++;
  }
  for (const e of m.events) e.min = Math.floor(e.tSec / 60);
  m.events.sort((a, b) => a.tSec - b.tSec);
  // physical_derived: independent CV check on the GPS feed (±6%)
  for (const n of m.lineup.starters) {
    const c = m.physical[n]?.catapult;
    if (!c) continue;
    const drift = 1 + (rng() - 0.5) * 0.12;
    m.physical[n].cv = {
      distKm: round1(c.distKm * drift),
      sprints: Math.round(c.sprints * drift),
      topSpeed: round1(c.topSpeed * drift),
      load: c.load,
    };
  }
  m.reconciliation = rec;
  m.summary = computeSummary(m); // v2 — reconciled events change the numbers
  m.status = "reconciled";
}

/* ——— world construction ——— */

function blankMatch(id: string, md: number, opp: string, ha: "H" | "A", status: MatchStatus): Match {
  return {
    id, md, opp, ha, status,
    lineup: { formation: "4-3-3", starters: SQUAD.filter((p) => p.starter).map((p) => p.n) },
    actionSet: [...DEFAULT_ACTIONS],
    clockSec: 0, half: 1, possUs: 52, score: [0, 0],
    events: [], physical: {},
  };
}

/** 5 reconciled matchdays + md6 in pre + md7 scheduled. Deterministic per seed. */
export function createWorld(seed = 42): World {
  const rng = makeRng(seed);
  const w: World = { squad: SQUAD, season: [], liveMatchId: null, seq: 0 };
  w.season = FIXTURES.map(([opp, ha], i) => blankMatch(`m${i + 1}`, i + 1, opp, ha, "scheduled"));
  for (let i = 0; i < 5; i++) {
    const m = w.season[i];
    m.status = "live";
    m.possUs = 44 + rng() * 17;
    while (m.clockSec < 90 * 60) liveSlice(w, m, rng);
    m.status = "fulltime";
    m.summary = computeSummary(m);
    m.status = "cv_pending";
    runCvOn(w, m, rng);
  }
  w.season[5].status = "pre";
  return w;
}

/* ——— speech parsing (port of parseSpeech) ——— */

export function playerByToken(squad: Player[], tok: string): Player | undefined {
  const t = tok.toLowerCase();
  return squad.find((p) => String(p.n) === t) ?? squad.find((p) => p.name.toLowerCase().startsWith(t));
}

export function parseSpeech(
  squad: Player[],
  actionSet: string[],
  txt: string,
): { player: number; action: string; zone: Zone | null } | null {
  if (!txt.trim()) return null;
  const toks = txt.trim().toLowerCase().split(/\s+/);
  const p = playerByToken(squad, toks[0]);
  let zone: Zone | null = null;
  const last = toks[toks.length - 1];
  if (/^\d+$/.test(last) && +last >= 1 && +last <= 18 && toks.length > 2) {
    zone = +last;
    toks.pop();
  }
  const actTxt = toks.slice(1).join(" ");
  const a =
    actionSet.find((x) => x.toLowerCase() === actTxt) ??
    actionSet.find((x) => x.toLowerCase().startsWith(actTxt.slice(0, 4)));
  if (!p || !a) return null;
  return { player: p.n, action: a, zone };
}

/* ——— reducer ——— */

export type WorldAction =
  | { type: "KICKOFF" }
  | { type: "TICK"; slices?: number; seed?: number } // 1 slice = 30 match seconds
  | { type: "SIM_TO_FT"; seed?: number }
  | { type: "TAG"; player: number; action: string; zone: Zone; via?: "tablet" | "speech"; seed?: number }
  | { type: "UNDO_EVENT"; id: string }
  | { type: "FULLTIME" }
  | { type: "RUN_CV"; seed?: number }
  | { type: "SET_FORMATION"; formation: string }
  | { type: "TOGGLE_STARTER"; n: number }
  | { type: "SET_ACTION_SET"; actions: string[] };

export function liveMatch(w: World): Match | undefined {
  return w.season.find((m) => m.id === w.liveMatchId);
}
export function preMatch(w: World): Match | undefined {
  return w.season.find((m) => m.status === "pre");
}
/** The match every module focuses on: live if running, else the latest with data. */
export function focusMatch(w: World): Match | undefined {
  return liveMatch(w) ?? preMatch(w) ?? [...w.season].reverse().find((m) => m.summary);
}

export function reduce(world: World, action: WorldAction): World {
  const w = structuredClone(world);
  const rng = makeRng(("seed" in action && action.seed !== undefined ? action.seed : w.seq * 7919 + 17));
  switch (action.type) {
    case "KICKOFF": {
      const m = preMatch(w);
      if (!m) throw new Error("no match in pre — lifecycle violation");
      m.status = "live";
      w.liveMatchId = m.id;
      return w;
    }
    case "TICK": {
      const m = liveMatch(w);
      if (!m || m.status !== "live") throw new Error("no live match");
      for (let i = 0; i < (action.slices ?? 1) && m.clockSec < 90 * 60; i++) liveSlice(w, m, rng);
      return w;
    }
    case "SIM_TO_FT": {
      const m = liveMatch(w);
      if (!m || m.status !== "live") throw new Error("no live match");
      while (m.clockSec < 90 * 60) liveSlice(w, m, rng);
      return w;
    }
    case "TAG": {
      const m = liveMatch(w);
      if (!m || m.status !== "live") throw new Error("no live match");
      const ev = pushEvent(w, m, {
        matchId: m.id, tSec: m.clockSec, min: Math.floor(m.clockSec / 60),
        team: "us", player: action.player, action: action.action, zone: action.zone,
        source: "collector", via: action.via ?? "tablet", status: "raw",
      });
      if (action.action === "Shot") ev.xg = round2(0.03 + rng() * 0.45);
      return w;
    }
    case "UNDO_EVENT": {
      // analyst corrects a mistap — live only, collector rows only (CV rows are never touched)
      const m = liveMatch(w);
      if (!m || m.status !== "live") throw new Error("undo only while live");
      const i = m.events.findIndex((e) => e.id === action.id && e.source === "collector");
      if (i >= 0) m.events.splice(i, 1);
      return w;
    }
    case "FULLTIME": {
      const m = liveMatch(w);
      if (!m || m.status !== "live") throw new Error("no live match");
      m.clockSec = 90 * 60;
      m.status = "fulltime";
      m.summary = computeSummary(m); // v1: event-based
      m.status = "cv_pending";
      w.liveMatchId = null;
      return w;
    }
    case "RUN_CV": {
      const m = w.season.find((x) => x.status === "cv_pending");
      if (!m) throw new Error("nothing cv_pending");
      runCvOn(w, m, rng);
      return w;
    }
    case "SET_FORMATION": {
      const m = preMatch(w) ?? liveMatch(w);
      if (!m) throw new Error("no configurable match");
      if (!FORM_COORDS[action.formation]) throw new Error(`unknown formation ${action.formation}`);
      m.lineup.formation = action.formation;
      return w;
    }
    case "TOGGLE_STARTER": {
      const m = preMatch(w);
      if (!m) throw new Error("lineup locks at kickoff");
      const s = m.lineup.starters;
      m.lineup.starters = s.includes(action.n) ? s.filter((x) => x !== action.n) : [...s, action.n];
      return w;
    }
    case "SET_ACTION_SET": {
      const m = preMatch(w);
      if (!m) throw new Error("action set locks at kickoff");
      m.actionSet = action.actions;
      return w;
    }
  }
}

/* ——— live aggregates (port of agg()) — board/dash tiles for one match ——— */

export function agg(m: Match) {
  const evs = m.events.filter((e) => e.status !== "rejected");
  const us = evs.filter((e) => e.team === "us");
  const them = evs.filter((e) => e.team === "them");
  const shotsUs = us.filter((e) => e.action === "Shot");
  const shotsTh = them.filter((e) => e.action === "Shot");
  const entries = them.filter((e) => ["Entry Left", "Entry Center", "Entry Right"].includes(e.action));
  return {
    us, them, shotsUs, shotsTh,
    xgUs: shotsUs.reduce((s, e) => s + (e.xg ?? 0), 0),
    xgTh: shotsTh.reduce((s, e) => s + (e.xg ?? 0.15), 0),
    rec: us.filter((e) => e.action === "Recovery" || e.action === "Interception").length,
    press: us.filter((e) => e.action === "Press").length,
    losses: us.filter((e) => e.action === "Loss").length,
    entries,
    entL: them.filter((e) => e.action === "Entry Left").length,
    entC: them.filter((e) => e.action === "Entry Center").length,
    entR: them.filter((e) => e.action === "Entry Right").length,
    finalThird: us.filter((e) => zoneRow(e.zone) >= 4).length,
  };
}
