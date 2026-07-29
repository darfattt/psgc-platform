/**
 * Rule-based insight engine — port of insights() + aiReadBoard() from df-platform.html.
 * Pure functions; the offline fallback the tactical board always has (no AI route in this phase).
 */
import { FORM_COORDS, SQUAD, agg, chan, zoneAt, zoneCol } from "./sim";
import type { InsightCard, Match, Shape } from "./types";

const OPP_LABEL = (m: Match) => m.opp;

/** Live match insights (board sidebar + dashboard). */
export function insights(m: Match): InsightCard[] {
  const a = agg(m);
  const out: InsightCard[] = [];
  if (a.entries.length >= 4) {
    const tot = a.entries.length, l = a.entL / tot, r = a.entR / tot;
    if (l >= 0.5)
      out.push({ kind: "warn", tag: "Defensive pattern", txt: `${Math.round(l * 100)}% of ${OPP_LABEL(m)} final-third entries come down our left — support Pratama, tuck Egy in.` });
    else if (r >= 0.5)
      out.push({ kind: "warn", tag: "Defensive pattern", txt: `${Math.round(r * 100)}% of ${OPP_LABEL(m)} entries come down our right — Asnawi needs cover.` });
  }
  if (a.press >= 3) {
    const winRate = a.rec / (a.press + 1);
    out.push({
      kind: winRate > 0.5 ? "good" : "",
      tag: "Pressing",
      txt: `Press → recovery conversion ${Math.round(winRate * 100)}%. ${winRate > 0.5 ? "Triggers are working — keep the line high." : "Presses aren't landing — check trigger timing."}`,
    });
  }
  if (a.shotsUs.length >= 3) {
    const zc: Record<number, number> = {};
    for (const e of a.shotsUs) zc[e.zone] = (zc[e.zone] ?? 0) + 1;
    const top = Object.entries(zc).sort((x, y) => y[1] - x[1])[0];
    if (top && top[1] >= 2)
      out.push({ kind: "good", tag: "Attacking", txt: `Shot cluster in zone ${top[0]} (${top[1]} shots) — that's the plan working.` });
  }
  const hot = m.lineup.starters.filter((n) => (m.physical[n]?.catapult?.load ?? 0) > 85);
  if (hot.length)
    out.push({
      kind: "warn",
      tag: "Physical · Catapult",
      txt: `High load: ${hot.map((n) => SQUAD.find((p) => p.n === n)?.name ?? `#${n}`).join(", ")} — consider fresh legs after 70'.`,
    });
  const avgXg = a.shotsUs.length ? a.xgUs / a.shotsUs.length : 0;
  if (a.shotsUs.length >= 4 && avgXg < 0.09)
    out.push({ kind: "", tag: "Shot quality", txt: `Avg xG/shot only ${avgXg.toFixed(2)} — lots of low-value shots. Work it into the box.` });
  return out.slice(0, 4);
}

/** The AI board read: interprets coach annotations against live data. */
export function readBoard(
  m: Match,
  shapes: Shape[],
  posOver: Record<number, [number, number]>,
  formation: string,
): InsightCard[] {
  const cards: InsightCard[] = [];
  const evs = m.events.filter((e) => e.status !== "rejected");

  // arrows → intended movement / passing lane
  for (const s of shapes) {
    if (s.type !== "arrow") continue;
    const z1 = zoneAt(s.x1, s.y1), z2 = zoneAt(s.x2, s.y2);
    const fwd = s.y2 < s.y1 - 6 ? "forward" : Math.abs(s.y2 - s.y1) <= 6 ? "lateral" : "backward";
    const ch = chan(s.x2);
    const inTarget = evs.filter((e) => e.team === "us" && e.zone === z2);
    const lossesStart = evs.filter((e) => e.team === "us" && e.zone === z1 && e.action === "Loss").length;
    const oppT = evs.filter((e) => e.team === "them" && e.zone === z2).length;
    const who: Record<string, number> = {};
    for (const e of inTarget) {
      const nm = SQUAD.find((p) => p.n === e.player)?.name ?? "?";
      who[nm] = (who[nm] ?? 0) + 1;
    }
    const top = Object.entries(who).sort((x, y) => y[1] - x[1])[0];
    cards.push({
      kind: fwd === "forward" ? "good" : "",
      tag: `Arrow · z${z1} → z${z2} (${fwd}, ${ch})`,
      txt: `Data in that lane: ${inTarget.length} of our actions in z${z2}${top ? ` (most: ${top[0]} ×${top[1]})` : ""}, ${oppT} opponent actions, ${lossesStart} losses at the origin z${z1}. ${
        fwd === "forward" && inTarget.length < 3
          ? "Under-used route — worth forcing; low opponent presence there."
          : oppT > inTarget.length
            ? "Contested lane — secure the first pass or switch away."
            : "Lane is live — keep feeding it."
      }`,
    });
  }

  // zone highlights → zone report
  for (const s of shapes) {
    if (s.type !== "zone") continue;
    const us = evs.filter((e) => e.team === "us" && e.zone === s.z);
    const th = evs.filter((e) => e.team === "them" && e.zone === s.z);
    const sh = us.filter((e) => e.action === "Shot");
    cards.push({
      kind: th.length > us.length ? "warn" : "",
      tag: `Zone ${s.z} highlighted`,
      txt: `${us.length} ours vs ${th.length} theirs in z${s.z}${sh.length ? `, ${sh.length} shot(s), xG ${sh.reduce((t, e) => t + (e.xg ?? 0), 0).toFixed(2)}` : ""}. ${
        th.length > us.length
          ? "They're winning this zone — add a body or press trigger here."
          : us.length >= 3
            ? "We dominate this zone — a good launch pad."
            : "Quiet zone so far."
      }`,
    });
  }

  // pen strokes → annotated area
  for (const s of shapes) {
    if (s.type !== "pen") continue;
    const zs = [...new Set(s.points.map(([x, y]) => zoneAt(x, y)))];
    const us = evs.filter((e) => e.team === "us" && zs.includes(e.zone)).length;
    const th = evs.filter((e) => e.team === "them" && zs.includes(e.zone)).length;
    cards.push({
      kind: "",
      tag: `Sketch over z${zs.join(", z")}`,
      txt: `That area holds ${us} of our actions and ${th} of theirs (${Math.round((100 * us) / Math.max(1, us + th))}% share). ${us + th > 6 ? "High-traffic area — worth a dedicated plan." : "Low traffic so far."}`,
    });
  }

  // moved players → shape change
  const coords = FORM_COORDS[formation] ?? FORM_COORDS["4-3-3"];
  const xi = m.lineup.starters;
  for (const [nStr, pos] of Object.entries(posOver)) {
    const i = xi.indexOf(+nStr);
    if (i < 0) continue;
    const p = SQUAD.find((x) => x.n === +nStr)!;
    const [ox, oy] = coords[i] ?? [34, 52];
    const dy = oy - pos[1], dx = pos[0] - ox;
    const dir = [
      Math.abs(dy) > 4 ? (dy > 0 ? `${Math.round(dy)}m higher` : `${Math.round(-dy)}m deeper`) : null,
      Math.abs(dx) > 4 ? (dx > 0 ? `${Math.round(dx)}m right` : `${Math.round(-dx)}m left`) : null,
    ].filter(Boolean).join(", ");
    if (!dir) continue;
    const ch = chan(pos[0]);
    const oppCh = evs.filter((e) => e.team === "them" && chan((zoneCol(e.zone) + 0.5) * (68 / 3)) === ch).length;
    const load = m.physical[p.n]?.catapult?.load ?? 0;
    const loadNote = load > 85
      ? `⚠ Load already ${Math.round(load)}% — the extra ground may need a sub plan.`
      : `Load ${Math.round(load)}% — capacity is there.`;
    cards.push({ kind: "", tag: `#${p.n} ${p.name} repositioned`, txt: `Moved ${dir} into the ${ch} channel — opponent has ${oppCh} actions there. ${loadNote}` });
  }

  if (!cards.length) {
    cards.push({ kind: "", tag: "Nothing drawn yet", txt: "Draw an arrow, highlight a zone, sketch an area, or move a player — then read the board again." });
  } else {
    const live = insights(m);
    if (live.length) cards.push(live[0]);
  }
  return cards;
}
