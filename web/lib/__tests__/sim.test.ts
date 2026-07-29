import { describe, expect, it } from "vitest";
import {
  agg,
  computeSummary,
  createWorld,
  focusMatch,
  liveMatch,
  parseSpeech,
  reduce,
  DEFAULT_ACTIONS,
  SQUAD,
  zoneAt,
  zoneCol,
  zoneRect,
  zoneRow,
} from "../sim";
import { physicalDelta, playerAggs, seasonTable, seasonTotals, teamStyle } from "../selectors";
import { insights, readBoard } from "../insights";
import type { World } from "../types";

const playedWorld = (): World => {
  let w = createWorld(42);
  w = reduce(w, { type: "KICKOFF" });
  w = reduce(w, { type: "SIM_TO_FT", seed: 7 });
  return w;
};

describe("createWorld", () => {
  it("is deterministic for the same seed", () => {
    expect(JSON.stringify(createWorld(42))).toBe(JSON.stringify(createWorld(42)));
  });

  it("builds 5 reconciled matchdays, md6 in pre, md7 scheduled", () => {
    const w = createWorld(42);
    expect(w.season.map((m) => m.status)).toEqual([
      "reconciled", "reconciled", "reconciled", "reconciled", "reconciled", "pre", "scheduled",
    ]);
  });

  it("generates full event sets for past matchdays so aggregates add up", () => {
    const w = createWorld(42);
    for (const m of w.season.slice(0, 5)) {
      expect(m.events.length).toBeGreaterThan(20);
      expect(m.summary).toBeDefined();
      expect(m.reconciliation).toBeDefined();
    }
  });

  it("tags provenance on every event and never leaves it blank", () => {
    const w = createWorld(42);
    for (const e of w.season.flatMap((m) => m.events)) {
      expect(["collector", "cv"]).toContain(e.source);
    }
  });
});

describe("lifecycle", () => {
  it("kickoff moves the pre match to live", () => {
    const w = reduce(createWorld(42), { type: "KICKOFF" });
    expect(liveMatch(w)?.md).toBe(6);
    expect(liveMatch(w)?.status).toBe("live");
  });

  it("tick advances the clock 30s per slice and accrues physical", () => {
    let w = reduce(createWorld(42), { type: "KICKOFF" });
    w = reduce(w, { type: "TICK", slices: 10, seed: 1 });
    const m = liveMatch(w)!;
    expect(m.clockSec).toBe(300);
    expect(m.physical[9]?.catapult?.distKm).toBeGreaterThan(0);
  });

  it("halftime flips at 45'", () => {
    let w = reduce(createWorld(42), { type: "KICKOFF" });
    w = reduce(w, { type: "TICK", slices: 90, seed: 1 });
    expect(liveMatch(w)!.half).toBe(2);
  });

  it("fulltime computes summary v1 and parks the match at cv_pending", () => {
    let w = playedWorld();
    w = reduce(w, { type: "FULLTIME" });
    const m = w.season[5];
    expect(m.status).toBe("cv_pending");
    expect(m.summary).toBeDefined();
    expect(w.liveMatchId).toBeNull();
  });

  it("guards illegal transitions", () => {
    const w = createWorld(42);
    expect(() => reduce(w, { type: "TICK" })).toThrow(/no live match/);
    expect(() => reduce(w, { type: "FULLTIME" })).toThrow(/no live match/);
    expect(() => reduce(w, { type: "RUN_CV" })).toThrow(/nothing cv_pending/);
    expect(() => reduce(reduce(w, { type: "KICKOFF" }), { type: "KICKOFF" })).toThrow(/no match in pre/);
  });

  it("locks lineup and action set once live", () => {
    const w = reduce(createWorld(42), { type: "KICKOFF" });
    expect(() => reduce(w, { type: "TOGGLE_STARTER", n: 14 })).toThrow(/locks at kickoff/);
    expect(() => reduce(w, { type: "SET_ACTION_SET", actions: ["Shot"] })).toThrow(/locks at kickoff/);
  });
});

describe("tagging", () => {
  it("TAG records a collector event with via=tablet at the current clock", () => {
    let w = reduce(createWorld(42), { type: "KICKOFF" });
    w = reduce(w, { type: "TICK", slices: 20, seed: 3 });
    w = reduce(w, { type: "TAG", player: 9, action: "Shot", zone: 14, seed: 5 });
    const ev = liveMatch(w)!.events.at(-1)!;
    expect(ev).toMatchObject({ team: "us", player: 9, action: "Shot", zone: 14, source: "collector", via: "tablet" });
    expect(ev.xg).toBeGreaterThan(0);
    expect(ev.tSec).toBe(600);
  });

  it("UNDO_EVENT removes a collector event while live, and only then", () => {
    let w = reduce(createWorld(42), { type: "KICKOFF" });
    w = reduce(w, { type: "TAG", player: 9, action: "Shot", zone: 14, seed: 5 });
    const id = liveMatch(w)!.events.at(-1)!.id;
    const n = liveMatch(w)!.events.length;
    w = reduce(w, { type: "UNDO_EVENT", id });
    expect(liveMatch(w)!.events.length).toBe(n - 1);
    expect(() => reduce(createWorld(42), { type: "UNDO_EVENT", id: "x" })).toThrow(/only while live/);
  });

  it("parseSpeech handles shirt numbers, name prefixes, and optional zones", () => {
    expect(parseSpeech(SQUAD, DEFAULT_ACTIONS, "9 shot 14")).toEqual({ player: 9, action: "Shot", zone: 14 });
    expect(parseSpeech(SQUAD, DEFAULT_ACTIONS, "egy cross 16")).toEqual({ player: 11, action: "Cross", zone: 16 });
    expect(parseSpeech(SQUAD, DEFAULT_ACTIONS, "10 key pass 14")).toEqual({ player: 10, action: "Key Pass", zone: 14 });
    expect(parseSpeech(SQUAD, DEFAULT_ACTIONS, "saddil dribble")).toEqual({ player: 7, action: "Dribble", zone: null });
    expect(parseSpeech(SQUAD, DEFAULT_ACTIONS, "nobody does nothing")).toBeNull();
    expect(parseSpeech(SQUAD, DEFAULT_ACTIONS, "")).toBeNull();
  });
});

describe("D+1 CV reconciliation", () => {
  const reconciled = () => {
    let w = playedWorld();
    w = reduce(w, { type: "FULLTIME" });
    const before = w.season[5].events.filter((e) => e.source === "collector").length;
    w = reduce(w, { type: "RUN_CV", seed: 11 });
    return { w, before, m: w.season[5] };
  };

  it("never deletes collector events", () => {
    const { before, m } = reconciled();
    expect(m.events.filter((e) => e.source === "collector").length).toBe(before);
  });

  it("keeps the original zone on corrections and stamps every verdict", () => {
    const { m } = reconciled();
    expect(m.status).toBe("reconciled");
    for (const e of m.events.filter((x) => x.source === "collector")) {
      expect(["confirmed", "zone_corrected", "rejected"]).toContain(e.status);
      if (e.status === "zone_corrected") expect(e.zoneOrig).toBeDefined();
    }
    const backfilled = m.events.filter((e) => e.source === "cv");
    expect(backfilled.length).toBe(m.reconciliation!.backfilled);
    for (const e of backfilled) expect(e.status).toBe("backfilled");
  });

  it("recomputes the summary (v2) and derives cv physical within a sane band", () => {
    let w = playedWorld();
    w = reduce(w, { type: "FULLTIME" });
    const v1 = w.season[5].summary!;
    w = reduce(w, { type: "RUN_CV", seed: 11 });
    const m = w.season[5];
    expect(m.summary).not.toEqual(undefined);
    // score never changes at reconciliation; event-derived numbers may
    expect(m.summary!.gf).toBe(v1.gf);
    expect(m.summary!.ga).toBe(v1.ga);
    for (const d of physicalDelta(m)) expect(Math.abs(d.deltaPct)).toBeLessThanOrEqual(8);
  });
});

describe("selectors (the dashboard owns no data)", () => {
  it("seasonTable includes the live match with a live badge", () => {
    let w = reduce(createWorld(42), { type: "KICKOFF" });
    w = reduce(w, { type: "TICK", slices: 30, seed: 2 });
    const rows = seasonTable(w);
    expect(rows).toHaveLength(6);
    expect(rows.at(-1)).toMatchObject({ md: 6, cv: "live" });
  });

  it("playerAggs accumulates across played + live matches", () => {
    const w = playedWorld();
    const rows = playerAggs(w);
    const dimas = rows.find((r) => r.n === 9)!;
    expect(dimas.mins).toBeGreaterThanOrEqual(540); // 5×90 + live
    expect(dimas.dist90).toBeGreaterThan(5); // km per 90 — outfielder runs 8-12
    expect(dimas.dist90).toBeLessThan(16);
    expect(dimas.load).toBeGreaterThan(0); // averaged across matches with physical data
    expect(dimas.load).toBeLessThanOrEqual(100);
    expect(rows[0].goals).toBeGreaterThanOrEqual(rows.at(-1)!.goals);
  });

  it("teamStyle and seasonTotals derive from played matches only", () => {
    const w = createWorld(42);
    const style = teamStyle(w);
    expect(style).toHaveLength(8);
    const totals = seasonTotals(w);
    expect(totals.played).toBe(5);
    expect(totals.w + totals.d + totals.l).toBe(5);
  });
});

describe("zones", () => {
  it("maps ids to grid coords and back", () => {
    expect(zoneCol(14)).toBe(1);
    expect(zoneRow(14)).toBe(4);
    const r = zoneRect(14);
    expect(zoneAt(r.x + r.w / 2, r.y + r.h / 2)).toBe(14);
    expect(zoneAt(1, 104)).toBe(1); // own-goal left corner
    expect(zoneAt(67, 1)).toBe(18); // final-third right corner
  });
});

describe("insights + board read", () => {
  it("produces at most 4 live insights on a played match", () => {
    const m = focusMatch(playedWorld())!;
    expect(insights(m).length).toBeLessThanOrEqual(4);
  });

  it("reads arrows/zones/pen/moves against the data and falls back when board is empty", () => {
    const m = focusMatch(playedWorld())!;
    expect(readBoard(m, [], {}, "4-3-3")[0].tag).toBe("Nothing drawn yet");
    const cards = readBoard(
      m,
      [
        { type: "arrow", color: "#1151ff", x1: 34, y1: 60, x2: 50, y2: 25 },
        { type: "zone", color: "#1151ff", z: 14 },
        { type: "pen", color: "#1151ff", points: [[10, 20], [20, 25], [30, 30]] },
      ],
      { 9: [50, 18] },
      "4-3-3",
    );
    expect(cards.some((c) => c.tag.startsWith("Arrow"))).toBe(true);
    expect(cards.some((c) => c.tag === "Zone 14 highlighted")).toBe(true);
    expect(cards.some((c) => c.tag.startsWith("Sketch"))).toBe(true);
    expect(cards.some((c) => c.tag.includes("repositioned"))).toBe(true);
  });
});

describe("tracking (D+1 CV sample)", () => {
  it("is deterministic, right-shaped, and stays on the pitch", async () => {
    const { makeTracking, FRAMES, speedKmh, pitchControl, shapeMetrics } = await import("../tracking");
    const a = makeTracking(7), b = makeTracking(7);
    expect(JSON.stringify(a.home[0].slice(0, 5))).toBe(JSON.stringify(b.home[0].slice(0, 5)));
    expect(a.home).toHaveLength(11);
    expect(a.away).toHaveLength(11);
    expect(a.home[0]).toHaveLength(FRAMES);
    for (const [x, y] of a.home[3]) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(68);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(105);
    }
    expect(speedKmh(a.home[3], 100)).toBeGreaterThanOrEqual(0);
    const pc = pitchControl(a, 100);
    expect(pc.homeShare).toBeGreaterThan(20);
    expect(pc.homeShare).toBeLessThan(80);
    const sm = shapeMetrics(a.home, 100);
    expect(sm.width).toBeGreaterThan(0);
    expect(sm.depth).toBeGreaterThan(0);
  });
});

describe("agg + computeSummary consistency", () => {
  it("summary poss/tilt/shots line up with agg on the same match", () => {
    const w = playedWorld();
    const m = focusMatch(w)!;
    const a = agg(m);
    const s = computeSummary(m);
    expect(s.shots).toBe(a.shotsUs.length);
    expect(s.shotsA).toBe(a.shotsTh.length);
    expect(s.gf + s.ga).toBe(m.score[0] + m.score[1]);
  });
});
