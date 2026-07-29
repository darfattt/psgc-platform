/**
 * Pure selectors — what the dashboard & CV modules render.
 * The modules own NO data (accepted wayfinder ticket 02): every number here
 * derives from events + physical samples in the shared world.
 */
import { computeSummary, round1, zoneRow } from "./sim";
import type { Match, MatchSummary, World } from "./types";

export interface SeasonRow extends MatchSummary {
  id: string;
  md: number;
  opp: string;
  ha: "H" | "A";
  status: Match["status"];
  cv: "done" | "pending" | "live";
}

export function seasonTable(w: World): SeasonRow[] {
  return w.season
    .filter((m) => m.summary || m.status === "live")
    .map((m) => ({
      id: m.id, md: m.md, opp: m.opp, ha: m.ha, status: m.status,
      ...(m.summary ?? computeSummary(m)),
      cv: m.status === "reconciled" ? "done" : m.status === "live" ? "live" : "pending",
    }));
}

export const resultOf = (r: { gf: number; ga: number }) => (r.gf > r.ga ? "W" : r.gf < r.ga ? "L" : "D");

export interface PlayerRow {
  n: number;
  name: string;
  pos: string;
  mins: number;
  goals: number;
  xg: number;
  keyPass: number;
  rec: number;
  dist90: number; // km per 90 (DASHBOARD-PLAN §3: "distance/90, sprints/90, average load")
  sprints90: number;
  load: number; // average load across matches with physical data (rotation flag when > 85)
}

export function playerAggs(w: World): PlayerRow[] {
  type Acc = Omit<PlayerRow, "dist90" | "sprints90" | "load"> & {
    distKm: number; sprints: number; loadSum: number; physMatches: number;
  };
  const rows = new Map<number, Acc>();
  for (const m of w.season) {
    if (!m.events.length && !Object.keys(m.physical).length) continue;
    const mins = m.status === "live" ? m.clockSec / 60 : m.summary ? 90 : 0;
    for (const n of m.lineup.starters) {
      const p = w.squad.find((x) => x.n === n);
      const r = rows.get(n) ?? {
        n, name: p?.name ?? `#${n}`, pos: p?.pos ?? "", mins: 0,
        goals: 0, xg: 0, keyPass: 0, rec: 0,
        distKm: 0, sprints: 0, loadSum: 0, physMatches: 0,
      };
      r.mins += mins;
      for (const e of m.events) {
        if (e.player !== n || e.team !== "us" || e.status === "rejected") continue;
        if (e.goal) r.goals++;
        r.xg += e.xg ?? 0;
        if (e.action === "Key Pass") r.keyPass++;
        if (e.action === "Recovery" || e.action === "Interception") r.rec++;
      }
      const phys = m.physical[n]?.cv ?? m.physical[n]?.catapult; // prefer cv once validated
      if (phys) {
        r.distKm += phys.distKm;
        r.sprints += phys.sprints;
        r.loadSum += phys.load;
        r.physMatches++;
      }
      rows.set(n, r);
    }
  }
  return [...rows.values()]
    .map(({ distKm, sprints, loadSum, physMatches, ...r }) => ({
      ...r,
      xg: round1(r.xg),
      mins: Math.round(r.mins),
      dist90: r.mins ? round1((distKm / r.mins) * 90) : 0,
      sprints90: r.mins ? round1((sprints / r.mins) * 90) : 0,
      load: physMatches ? Math.round(loadSum / physMatches) : 0,
    }))
    .sort((a, b) => b.goals - a.goals || b.xg - a.xg);
}

/** Our action share by third (own / middle / final) across played matches — Team Style block. */
export function thirdDistribution(w: World): { third: string; pct: number }[] {
  const evs = w.season.filter((m) => m.summary).flatMap((m) =>
    m.events.filter((e) => e.team === "us" && e.status !== "rejected"),
  );
  const tot = Math.max(1, evs.length);
  const share = (lo: number, hi: number) =>
    Math.round((evs.filter((e) => zoneRow(e.zone) >= lo && zoneRow(e.zone) <= hi).length / tot) * 100);
  return [
    { third: "Own third", pct: share(0, 1) },
    { third: "Middle third", pct: share(2, 3) },
    { third: "Final third", pct: share(4, 5) },
  ];
}

/** League-average baselines (static demo values from df-dashboard.html). */
export const LEAGUE_AVG: [string, number][] = [
  ["Possession %", 50], ["PPDA (lower = more press)", 11.2], ["Field tilt %", 50],
  ["Shots /match", 11.0], ["xG /match", 1.32], ["High recoveries /match", 10],
  ["Crosses /match", 14], ["Directness (prog. dist share)", 42],
];

export function teamStyle(w: World): { metric: string; us: number; league: number }[] {
  const played = w.season.filter((m) => m.summary);
  if (!played.length) return LEAGUE_AVG.map(([metric, league]) => ({ metric, us: league, league }));
  const n = played.length;
  const sum = (f: (m: Match) => number) => played.reduce((s, m) => s + f(m), 0);
  const evs = (m: Match) => m.events.filter((e) => e.status !== "rejected" && e.team === "us");
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const highRec = (m: Match) => evs(m).filter((e) => (e.action === "Recovery" || e.action === "Interception") && zoneRow(e.zone) >= 3).length;
  const crosses = (m: Match) => evs(m).filter((e) => e.action === "Cross").length;
  const directness = (m: Match) => {
    const u = evs(m);
    return u.length ? Math.round((u.filter((e) => ["Long Ball Trap", "Switch Play", "Clearance", "Cross"].includes(e.action)).length / u.length) * 100) + 25 : 40;
  };
  const vals: number[] = [
    r1(sum((m) => m.summary!.poss) / n),
    r1(sum((m) => m.summary!.ppda) / n),
    r1(sum((m) => m.summary!.tilt) / n),
    r1(sum((m) => m.summary!.shots) / n),
    r1(sum((m) => m.summary!.xg) / n),
    r1(sum(highRec) / n),
    r1(sum(crosses) / n),
    r1(sum(directness) / n),
  ];
  return LEAGUE_AVG.map(([metric, league], i) => ({ metric, us: vals[i], league }));
}

/** CV-vs-Catapult per player — the independent GPS check (CV-MODELLING-PLAN §4.2). */
export function physicalDelta(m: Match) {
  return Object.entries(m.physical).flatMap(([n, p]) =>
    p.cv && p.catapult
      ? [{
          n: +n,
          catKm: p.catapult.distKm,
          cvKm: p.cv.distKm,
          deltaPct: Math.round(((p.cv.distKm - p.catapult.distKm) / Math.max(0.1, p.catapult.distKm)) * 1000) / 10,
        }]
      : [],
  );
}

/** Season W-D-L + totals for the dashboard header tiles. */
export function seasonTotals(w: World) {
  const rows = seasonTable(w).filter((r) => r.status !== "live");
  const wdl = { w: 0, d: 0, l: 0 };
  for (const r of rows) wdl[resultOf(r).toLowerCase() as "w" | "d" | "l"]++;
  const n = Math.max(1, rows.length);
  const r1 = (x: number) => Math.round(x * 10) / 10;
  return {
    played: rows.length, ...wdl,
    gf: rows.reduce((s, r) => s + r.gf, 0), ga: rows.reduce((s, r) => s + r.ga, 0),
    xg: r1(rows.reduce((s, r) => s + r.xg, 0)), xga: r1(rows.reduce((s, r) => s + r.xga, 0)),
    avgPoss: Math.round(rows.reduce((s, r) => s + r.poss, 0) / n),
    avgPpda: r1(rows.reduce((s, r) => s + r.ppda, 0) / n),
  };
}
