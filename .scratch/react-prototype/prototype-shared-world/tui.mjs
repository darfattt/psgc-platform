// PROTOTYPE — throwaway TUI shell over world.mjs. Not production code.
import { createWorld, reduce, seasonTable, playerAggs, physicalDelta } from "./world.mjs";

const B = (s) => `\x1b[1m${s}\x1b[0m`, D = (s) => `\x1b[2m${s}\x1b[0m`;
let world = createWorld(42);
let view = "season";
let msg = "world created — 5 reconciled matchdays, md6 in pre";

const pad = (v, n) => String(v).padEnd(n);
const num = (v, n) => String(v).padStart(n);

function liveMatch() { return world.season.find((m) => m.id === world.liveMatchId); }
function focusMatch() { return liveMatch() ?? [...world.season].reverse().find((m) => m.summary); }

function renderSeason() {
  const rows = seasonTable(world);
  let out = B("SEASON — dashboard view (all derived via seasonTable(world))\n");
  out += D(" md opp          res   xG–xGA  poss ppda tilt  CV\n");
  for (const r of rows) {
    const res = `${r.gf}–${r.ga}`;
    out += ` ${num(r.md, 2)} ${pad(r.opp, 12)} ${pad(res, 5)} ${num(r.xg, 4)}–${pad(r.xga, 4)} ${num(r.poss, 3)}% ${num(r.ppda, 4)} ${num(r.tilt, 3)}%  ${r.cv === "done" ? "CV ✓" : r.cv === "—" ? D("live") : D("D+1 pending")}\n`;
  }
  return out;
}

function renderPlayers() {
  let out = B("PLAYERS — dashboard view (derived via playerAggs(world), incl. live match)\n");
  out += D("  # name      mins goals   xG  keyP  rec  km  spr\n");
  for (const r of playerAggs(world).slice(0, 10))
    out += ` ${num(r.n, 2)} ${pad(r.name, 9)} ${num(Math.round(r.mins), 4)} ${num(r.goals, 5)} ${num(r.xg, 5)} ${num(r.keyPass, 5)} ${num(r.rec, 4)} ${num(r.distKm, 5)} ${num(r.sprints, 4)}\n`;
  return out;
}

function renderMatch() {
  const m = focusMatch();
  if (!m) return "no match yet";
  const clock = `${String(Math.floor(m.clockSec / 60)).padStart(2, "0")}'`;
  const s = m.summary ?? null;
  let out = B(`MD${m.md} vs ${m.opp} — status: ${m.status}  clock: ${clock}\n`);
  const bySrc = m.events.reduce((a, e) => ((a[e.source] = (a[e.source] ?? 0) + 1), a), {});
  const byStatus = m.events.reduce((a, e) => ((a[e.status] = (a[e.status] ?? 0) + 1), a), {});
  out += ` events: ${m.events.length}  ${D("by source")} ${JSON.stringify(bySrc)}  ${D("by status")} ${JSON.stringify(byStatus)}\n`;
  if (s) out += ` summary: ${s.gf}–${s.ga}  xG ${s.xg}–${s.xga}  poss ${s.poss}%  ppda ${s.ppda}  tilt ${s.tilt}%\n`;
  if (m.reconciliation) out += ` reconciliation: ${JSON.stringify(m.reconciliation)}\n`;
  const pd = physicalDelta(m);
  if (pd.length) out += ` cv-vs-catapult km Δ%: ${pd.slice(0, 6).map((d) => `#${d.n} ${d.deltaPct > 0 ? "+" : ""}${d.deltaPct}%`).join("  ")}\n`;
  out += D(" last events:\n");
  for (const e of m.events.slice(-6))
    out += D(`  ${e.min}' ${e.team} ${e.player ? "#" + e.player : "—"} ${e.action} z${e.zone}${e.zoneOrig ? "(was " + e.zoneOrig + ")" : ""} [${e.source}/${e.status}]${e.goal ? " GOAL" : ""}\n`);
  return out;
}

function frame() {
  console.clear();
  const lm = liveMatch();
  console.log(B("PSGC PLATFORM — shared-world prototype") + D(`   live: ${lm ? "MD" + lm.md + " " + Math.floor(lm.clockSec / 60) + "'" : "none"}`));
  console.log(D(msg) + "\n");
  console.log(view === "season" ? renderSeason() : view === "players" ? renderPlayers() : renderMatch());
  console.log(
    `${B("[k]")}${D(" kickoff ")}${B("[t]")}${D(" +5min ")}${B("[e]")}${D(" tag Dimas Shot z14 ")}${B("[f]")}${D(" full time ")}${B("[c]")}${D(" run D+1 CV ")}` +
    `${B("[1]")}${D(" season ")}${B("[2]")}${D(" players ")}${B("[3]")}${D(" match ")}${B("[q]")}${D(" quit")}`
  );
}

function act(fn) {
  try { world = fn(); } catch (e) { msg = "⚠ " + e.message; return; }
}

process.stdin.setRawMode(true);
process.stdin.resume();
process.stdin.on("data", (buf) => {
  const key = buf.toString();
  if (key === "q" || key === "\x03") { process.stdin.setRawMode(false); process.exit(0); }
  else if (key === "k") { act(() => reduce(world, { type: "KICKOFF" })); msg = "kickoff — md6 is live; watch it appear in [1] season"; view = "match"; }
  else if (key === "t") { act(() => reduce(world, { type: "TICK", secs: 300 })); msg = "+5 min — collector auto-events + catapult accrual"; }
  else if (key === "e") { act(() => reduce(world, { type: "TAG", player: 9, action: "Shot", zone: 14 })); msg = "tagged: #9 Dimas Shot zone 14 (collector)"; }
  else if (key === "f") { act(() => reduce(world, { type: "FULLTIME" })); msg = "full time — summary v1 computed, match is cv_pending"; view = "season"; }
  else if (key === "c") { act(() => reduce(world, { type: "RUN_CV" })); msg = "D+1 CV done — zones corrected, events backfilled, summary v2, CV ✓"; view = "match"; }
  else if (key === "1") view = "season";
  else if (key === "2") view = "players";
  else if (key === "3") view = "match";
  frame();
});
frame();
