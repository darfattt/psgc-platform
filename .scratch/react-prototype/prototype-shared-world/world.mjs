// PROTOTYPE — pure world logic. No I/O, no terminal code. Implements types.ts.
// reduce(world, action) -> world  (fresh object; prototype uses structuredClone for simplicity)

const SQUAD = [
  { n: 1, name: "Rendy", pos: "GK", starter: true }, { n: 2, name: "Asnawi", pos: "RB", starter: true },
  { n: 5, name: "Rizky", pos: "CB", starter: true }, { n: 4, name: "Fachri", pos: "CB", starter: true },
  { n: 3, name: "Pratama", pos: "LB", starter: true }, { n: 6, name: "Marc", pos: "DM", starter: true },
  { n: 8, name: "Ricky", pos: "CM", starter: true }, { n: 10, name: "Ezra", pos: "AM", starter: true },
  { n: 7, name: "Saddil", pos: "RW", starter: true }, { n: 9, name: "Dimas", pos: "ST", starter: true },
  { n: 11, name: "Egy", pos: "LW", starter: true },
  { n: 14, name: "Beckham", pos: "CM", starter: false }, { n: 16, name: "Hokky", pos: "ST", starter: false },
];
const ACTIONS = ["Shot", "Key Pass", "Cross", "Dribble", "Tackle", "Interception", "Recovery", "Press", "Loss", "Clearance"];
const FIXTURES = [
  ["Bali Utd", "H"], ["Persija", "A"], ["Arema", "H"], ["PSM", "A"], ["Persebaya", "H"],
  ["Garuda Utd", "H"], // ← md6: the live one
  ["Persita", "A"],
];

export function makeRng(seed) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648), s / 2147483648);
}

let evSeq = 0;
const evId = () => `ev${++evSeq}`;

function makeEvent(matchId, tSec, rng, { team, player, action, zone, source }) {
  const isShot = action === "Shot";
  return {
    id: evId(), matchId, tSec, min: Math.floor(tSec / 60), team,
    player, action, zone,
    xg: isShot ? Math.round((0.03 + rng() * 0.4) * 100) / 100 : undefined,
    goal: isShot ? rng() < 0.11 : undefined,
    source, status: "raw",
  };
}

function randomEvent(match, tSec, rng, source = "collector") {
  const team = rng() < 0.55 ? "us" : "them";
  const starters = match.lineup.starters;
  return makeEvent(match.id, tSec, rng, {
    team,
    player: team === "us" ? starters[Math.floor(rng() * starters.length)] : undefined,
    action: ACTIONS[Math.floor(rng() * ACTIONS.length)],
    zone: 1 + Math.floor(rng() * 18),
    source,
  });
}

// ——— summary: ALWAYS derived from events + physical, never hand-stored ———
export function computeSummary(match) {
  const live = match.events.filter((e) => e.status !== "rejected");
  const us = live.filter((e) => e.team === "us");
  const them = live.filter((e) => e.team === "them");
  const shotsU = us.filter((e) => e.action === "Shot");
  const shotsT = them.filter((e) => e.action === "Shot");
  const round1 = (x) => Math.round(x * 10) / 10;
  const oppPasses = them.filter((e) => !["Tackle", "Interception", "Recovery", "Press", "Clearance"].includes(e.action)).length;
  const defActs = us.filter((e) => ["Tackle", "Interception", "Recovery", "Press"].includes(e.action)).length;
  const inFinalHalf = (e) => Math.floor((e.zone - 1) / 3) >= 3; // rows 3..5 = opp half
  return {
    gf: us.filter((e) => e.goal).length, ga: them.filter((e) => e.goal).length,
    xg: round1(shotsU.reduce((s, e) => s + (e.xg ?? 0), 0)),
    xga: round1(shotsT.reduce((s, e) => s + (e.xg ?? 0), 0)),
    poss: live.length ? Math.round((us.length / live.length) * 100) : 50, // tagged-event share until CV
    shots: shotsU.length, shotsA: shotsT.length,
    ppda: defActs ? round1(oppPasses / defActs) : 99,
    tilt: us.length ? Math.round((us.filter(inFinalHalf).length / us.length) * 100) : 50,
  };
}

// ——— world construction: 5 played (reconciled) matchdays, md6 at pre, md7 scheduled ———
export function createWorld(seed = 42) {
  const rng = makeRng(seed);
  const season = FIXTURES.map(([opp, ha], i) => ({
    id: `m${i + 1}`, md: i + 1, opp, ha,
    status: "scheduled",
    lineup: { formation: "4-3-3", starters: SQUAD.filter((p) => p.starter).map((p) => p.n) },
    actionSet: [...ACTIONS],
    clockSec: 0, events: [], physical: {},
  }));
  const world = { squad: SQUAD, season, liveMatchId: null };
  for (let i = 0; i < 5; i++) {
    let m = season[i];
    m.status = "live";
    for (let t = 60; t <= 90 * 60; t += 60 + Math.floor(rng() * 180)) m.events.push(randomEvent(m, t, rng));
    accruePhysical(m, 90 * 60, rng);
    m.status = "fulltime";
    m.summary = computeSummary(m);
    m.status = "cv_pending";
    runCv(m, rng); // past matchdays already reconciled
  }
  season[5].status = "pre";
  return world;
}

function accruePhysical(match, secs, rng) {
  for (const n of match.lineup.starters) {
    const p = (match.physical[n] ??= {});
    const c = (p.catapult ??= { distKm: 0, sprints: 0, topSpeed: 28 + rng() * 6, load: 35 + rng() * 20 });
    c.distKm = Math.round((c.distKm + (secs / 3600) * (8 + rng() * 3)) * 10) / 10;
    c.sprints += Math.floor((secs / 60) * 0.25 * rng());
    c.load = Math.min(100, Math.round(c.load + (secs / 60) * (0.55 + rng() * 0.3)));
  }
}

// ——— D+1 CV sequence: correct / backfill / reject / derive — never delete collector rows ———
function runCv(match, rng) {
  match.status = "cv_processing";
  const rec = { matched: 0, zoneCorrected: 0, backfilled: 0, rejected: 0 };
  for (const e of match.events.filter((e) => e.source === "collector")) {
    const r = rng();
    if (r < 0.72) { e.status = "confirmed"; rec.matched++; }
    else if (r < 0.9) { e.zoneOrig = e.zone; e.zone = Math.max(1, Math.min(18, e.zone + (rng() < 0.5 ? -1 : 1))); e.status = "zone_corrected"; rec.zoneCorrected++; }
    else if (r < 0.97) { e.status = "confirmed"; rec.matched++; }
    else { e.status = "rejected"; rec.rejected++; }
  }
  const extra = 6 + Math.floor(rng() * 10);
  for (let i = 0; i < extra; i++) {
    const ev = randomEvent(match, Math.floor(rng() * 90 * 60), rng, "cv");
    ev.status = "backfilled"; ev.goal = false;
    match.events.push(ev); rec.backfilled++;
  }
  match.events.sort((a, b) => a.tSec - b.tSec);
  for (const n of match.lineup.starters) {          // physical_derived: independent check on GPS
    const c = match.physical[n]?.catapult; if (!c) continue;
    const drift = 1 + (rng() - 0.5) * 0.12;         // cv within ±6% of catapult
    match.physical[n].cv = { distKm: Math.round(c.distKm * drift * 10) / 10, sprints: Math.round(c.sprints * drift), topSpeed: Math.round(c.topSpeed * drift * 10) / 10, load: c.load };
  }
  match.reconciliation = rec;
  match.summary = computeSummary(match);            // v2 summary — reconciled events change the numbers
  match.status = "reconciled";
}

// ——— reducer ———
export function reduce(world, action) {
  const w = structuredClone(world);
  const live = () => w.season.find((m) => m.id === w.liveMatchId);
  const rng = makeRng((action.seed ?? 7) + evSeq);
  switch (action.type) {
    case "KICKOFF": {
      const m = w.season.find((x) => x.status === "pre");
      if (!m) throw new Error("no match in pre — lifecycle violation");
      m.status = "live"; w.liveMatchId = m.id; return w;
    }
    case "TICK": { // advance clock; collector auto-events + catapult accrual
      const m = live(); if (!m || m.status !== "live") throw new Error("no live match");
      const from = m.clockSec, secs = action.secs ?? 300;
      m.clockSec = Math.min(90 * 60, from + secs);
      for (let t = from + 45; t < m.clockSec; t += 60 + Math.floor(rng() * 150)) m.events.push(randomEvent(m, t, rng));
      accruePhysical(m, m.clockSec - from, rng);
      return w;
    }
    case "TAG": { // analyst taps player → zone → action on the tablet
      const m = live(); if (!m || m.status !== "live") throw new Error("no live match");
      m.events.push(makeEvent(m.id, m.clockSec, rng, { team: "us", player: action.player, action: action.action, zone: action.zone, source: "collector" }));
      return w;
    }
    case "FULLTIME": {
      const m = live(); if (!m || m.status !== "live") throw new Error("no live match");
      m.clockSec = 90 * 60; m.status = "fulltime";
      m.summary = computeSummary(m);                // v1: event-based
      m.status = "cv_pending"; w.liveMatchId = null;
      return w;
    }
    case "RUN_CV": {
      const m = w.season.find((x) => x.status === "cv_pending");
      if (!m) throw new Error("nothing cv_pending");
      runCv(m, rng); return w;
    }
    default: throw new Error(`unknown action ${action.type}`);
  }
}

// ——— selectors: what dashboard/CV modules render — they own no data ———
export const seasonTable = (w) =>
  w.season.filter((m) => m.summary || m.status === "live").map((m) => ({
    md: m.md, opp: m.opp, ha: m.ha, status: m.status,
    ...(m.summary ?? computeSummary(m)),
    cv: m.status === "reconciled" ? "done" : m.status === "live" ? "—" : "pending",
  }));

export function playerAggs(w) {
  const rows = new Map();
  for (const m of w.season) {
    if (!m.events.length) continue;
    const mins = m.status === "live" ? m.clockSec / 60 : 90;
    for (const n of m.lineup.starters) {
      const r = rows.get(n) ?? { n, name: w.squad.find((p) => p.n === n)?.name, mins: 0, goals: 0, xg: 0, keyPass: 0, rec: 0, distKm: 0, sprints: 0 };
      r.mins += mins;
      for (const e of m.events) if (e.player === n && e.status !== "rejected") {
        if (e.goal) r.goals++;
        r.xg += e.xg ?? 0;
        if (e.action === "Key Pass") r.keyPass++;
        if (e.action === "Recovery") r.rec++;
      }
      const phys = m.physical[n]?.cv ?? m.physical[n]?.catapult; // prefer cv once validated
      if (phys) { r.distKm += phys.distKm; r.sprints += phys.sprints; }
      rows.set(n, r);
    }
  }
  return [...rows.values()].map((r) => ({ ...r, xg: Math.round(r.xg * 10) / 10, distKm: Math.round(r.distKm * 10) / 10 })).sort((a, b) => b.goals - a.goals || b.xg - a.xg);
}

export const physicalDelta = (m) =>
  Object.entries(m.physical).flatMap(([n, p]) =>
    p.cv && p.catapult ? [{ n: +n, catKm: p.catapult.distKm, cvKm: p.cv.distKm, deltaPct: Math.round(((p.cv.distKm - p.catapult.distKm) / p.catapult.distKm) * 1000) / 10 }] : []);
