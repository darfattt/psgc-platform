"use client";
/**
 * Reports Dashboard — the management surface (DASHBOARD-PLAN.md, port of df-dashboard.html).
 * Reads ONLY shared-world selectors: the match you tag in the collector appears here live,
 * and the D+1 CV run flips its badge. Provenance chips stay on every page.
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import { Chip, Kicker, SectionTitle, TabBar, Tile, VsRow } from "@/components/ui/primitives";
import {
  physicalDelta,
  playerAggs,
  resultOf,
  seasonTable,
  seasonTotals,
  teamStyle,
  thirdDistribution,
  type SeasonRow,
} from "@/lib/selectors";
import { useStore } from "@/lib/store";

type Tab = "season" | "team" | "players" | "match";

function CvBadge({ cv }: { cv: SeasonRow["cv"] }) {
  if (cv === "done") return <span className="text-[11px] font-semibold text-success whitespace-nowrap">CV ✓</span>;
  if (cv === "live") return <span className="text-[11px] font-semibold text-sale whitespace-nowrap">● LIVE</span>;
  return <span className="text-[11px] font-semibold text-stone whitespace-nowrap">CV D+1 pending</span>;
}

function ResBadge({ r }: { r: string }) {
  const cls = r === "W" ? "bg-success text-canvas" : r === "L" ? "bg-sale text-canvas" : "bg-cloud text-ink";
  return <span className={`inline-block w-6 h-6 rounded-pill text-center text-[13px] font-bold leading-6 ${cls}`}>{r}</span>;
}

/** xG-for vs xG-against per matchday, tap → match report. */
function XgTrend({ rows, onPick }: { rows: SeasonRow[]; onPick: (id: string) => void }) {
  const max = Math.max(2.5, ...rows.flatMap((r) => [r.xg, r.xga]));
  const W = 560, H = 150, pad = 24;
  const x = (i: number) => pad + (i * (W - 2 * pad)) / Math.max(1, rows.length - 1);
  const y = (v: number) => H - 18 - (v / max) * (H - 36);
  const path = (get: (r: SeasonRow) => number) => rows.map((r, i) => `${i ? "L" : "M"}${x(i)},${y(get(r))}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      {[1, 2].map((v) => v <= max && (
        <g key={v}>
          <line x1={pad} x2={W - pad} y1={y(v)} y2={y(v)} stroke="var(--color-hairline-soft)" strokeWidth="1" />
          <text x={4} y={y(v) + 3} fontSize="9" fill="var(--color-stone)">{v}.0</text>
        </g>
      ))}
      <path d={path((r) => r.xg)} fill="none" stroke="var(--color-ink)" strokeWidth="2" />
      <path d={path((r) => r.xga)} fill="none" stroke="var(--color-stone)" strokeWidth="2" strokeDasharray="4 3" />
      {rows.map((r, i) => (
        <g key={r.id} className="cursor-pointer" onClick={() => onPick(r.id)}>
          <circle cx={x(i)} cy={y(r.xg)} r="4" fill="var(--color-ink)" />
          <circle cx={x(i)} cy={y(r.xga)} r="3.5" fill="var(--color-canvas)" stroke="var(--color-stone)" strokeWidth="1.5" />
          <text x={x(i)} y={H - 4} fontSize="9" fill="var(--color-mute)" textAnchor="middle">MD{r.md}</text>
        </g>
      ))}
      <g fontSize="9.5">
        <circle cx={W - 130} cy={12} r="4" fill="var(--color-ink)" />
        <text x={W - 122} y={15} fill="var(--color-mute)">xG for</text>
        <circle cx={W - 70} cy={12} r="3.5" fill="var(--color-canvas)" stroke="var(--color-stone)" strokeWidth="1.5" />
        <text x={W - 62} y={15} fill="var(--color-mute)">xG against</text>
      </g>
    </svg>
  );
}

function SeasonTab({ onPick }: { onPick: (id: string) => void }) {
  const world = useStore((s) => s.world);
  const rows = seasonTable(world);
  const t = seasonTotals(world);
  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <Tile label="Record" value={`${t.w}-${t.d}-${t.l}`} sub={`${t.played} played`} />
        <Tile label="Goals for / against" value={`${t.gf} / ${t.ga}`} sub={`xG ${t.xg} / ${t.xga}`} />
        <Tile label="Avg possession" value={`${t.avgPoss}%`} sub="tagged-event share" />
        <Tile label="Avg PPDA" value={t.avgPpda} sub="lower = more press" />
        <Tile label="Points trend" value={t.w * 3 + t.d} sub="from played matches" />
      </div>
      <Kicker>xG trend — tap a matchday for the report</Kicker>
      <div className="bg-canvas border border-hairline-soft rounded-card p-3">
        <XgTrend rows={rows.filter((r) => r.cv !== "live")} onPick={onPick} />
      </div>
      <Kicker>Matches</Kicker>
      <div className="flex flex-col">
        {rows.map((r) => (
          <button
            key={r.id}
            onClick={() => onPick(r.id)}
            className="flex items-center gap-3 py-2.5 border-b border-hairline-soft text-sm text-left hover:bg-cloud px-2 rounded-card transition-colors"
          >
            <span className="text-stone w-10">MD{r.md}</span>
            {r.cv !== "live" ? <ResBadge r={resultOf(r)} /> : <span className="w-6" />}
            <span className="font-medium">
              {r.ha === "H" ? "PSGC — " + r.opp : r.opp + " — PSGC"}
            </span>
            <b>{r.ha === "H" ? `${r.gf}–${r.ga}` : `${r.ga}–${r.gf}`}</b>
            <span className="text-mute hidden sm:inline">xG {r.xg}–{r.xga} · poss {r.poss}% · PPDA {r.ppda}</span>
            <span className="ml-auto">
              <CvBadge cv={r.cv} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function TeamTab() {
  const world = useStore((s) => s.world);
  const style = teamStyle(world);
  const thirds = thirdDistribution(world);
  const t = seasonTotals(world);
  return (
    <div>
      <SectionTitle>Game control</SectionTitle>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-2xl">
        <Tile label="Avg possession" value={`${t.avgPoss}%`} sub="tagged-event share (CV refines)" />
        <Tile label="Avg PPDA" value={t.avgPpda} sub="approximate from collector events" />
        <Tile label="xG diff /match" value={(Math.round(((t.xg - t.xga) / Math.max(1, t.played)) * 100) / 100).toFixed(2)} />
        <Tile label="Goal diff" value={t.gf - t.ga} sub={`${t.gf} for · ${t.ga} against`} />
      </div>
      <Kicker>Action distribution by third (ours)</Kicker>
      <div className="max-w-2xl">
        {thirds.map((x) => (
          <div key={x.third} className="py-1.5">
            <div className="flex justify-between text-[13px] mb-1">
              <span>{x.third}</span>
              <b>{x.pct}%</b>
            </div>
            <div className="h-1.5 rounded-pill bg-hairline-soft">
              <div className="h-full rounded-pill bg-ink" style={{ width: `${x.pct}%` }} />
            </div>
          </div>
        ))}
      </div>
      <SectionTitle>Team style vs league average</SectionTitle>
      <div className="max-w-2xl">
        {style.map((s) => {
          const max = Math.max(s.us, s.league) * 1.4 || 1;
          return (
            <div key={s.metric} className="py-2">
              <div className="flex justify-between text-[13px] mb-1">
                <span>{s.metric}</span>
                <span>
                  <b>{s.us}</b> <span className="text-stone">vs league {s.league}</span>
                </span>
              </div>
              <div className="relative h-1.5 rounded-pill bg-hairline-soft">
                <div className="absolute h-full rounded-pill bg-ink" style={{ width: `${(s.us / max) * 100}%` }} />
                <div className="absolute top-[-2px] h-2.5 w-0.5 bg-stone" style={{ left: `${(s.league / max) * 100}%` }} />
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-mute mt-4">
        This page monitors the team&apos;s identity over time — the same profile Scout v5 uses for team-style fit.
        League averages are demo baselines. Set-piece splits arrive once the action taxonomy models corners/free kicks
        (Collector custom actions).
      </p>
    </div>
  );
}

function PlayersTab() {
  const world = useStore((s) => s.world);
  const [posF, setPosF] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<string>("goals");
  const [dir, setDir] = useState(-1);
  const rows = useMemo(() => {
    let r = playerAggs(world);
    if (posF) r = r.filter((x) => (posF === "GK" ? x.pos === "GK" : posF === "DF" ? ["RB", "CB", "LB"].includes(x.pos) : posF === "MF" ? ["DM", "CM", "AM"].includes(x.pos) : ["RW", "ST", "LW"].includes(x.pos)));
    return [...r].sort((a, b) => {
      const av = (a as unknown as Record<string, number>)[sortKey] ?? 0;
      const bv = (b as unknown as Record<string, number>)[sortKey] ?? 0;
      return dir === -1 ? bv - av : av - bv;
    });
  }, [world, posF, sortKey, dir]);
  const cols: [string, string][] = [
    ["mins", "Mins"], ["goals", "Goals"], ["xg", "xG"], ["keyPass", "Key P"],
    ["rec", "Rec"], ["dist90", "km/90"], ["sprints90", "Spr/90"], ["load", "Avg load"],
  ];
  const sort = (k: string) => {
    if (sortKey === k) setDir(-dir);
    else { setSortKey(k); setDir(-1); }
  };
  return (
    <div>
      <div className="flex gap-2 mb-4">
        {[null, "GK", "DF", "MF", "FW"].map((p) => (
          <Chip key={p ?? "all"} active={posF === p} onClick={() => setPosF(p)}>
            {p ?? "All"}
          </Chip>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[680px]">
          <thead>
            <tr className="text-left text-mute border-b border-hairline">
              <th className="py-2 font-medium">Player</th>
              {cols.map(([k, l]) => (
                <th key={k} className="font-medium cursor-pointer select-none" onClick={() => sort(k)}>
                  {l} {sortKey === k ? (dir === -1 ? "↓" : "↑") : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.n} className="border-b border-hairline-soft">
                <td className="py-1.5">
                  {r.name} <span className="text-stone text-xs">#{r.n} {r.pos}</span>
                </td>
                <td>{r.mins}</td>
                <td>{r.goals}</td>
                <td>{r.xg}</td>
                <td>{r.keyPass}</td>
                <td>{r.rec}</td>
                <td>{r.dist90}</td>
                <td>{r.sprints90}</td>
                <td>
                  <span className={r.load > 85 ? "text-sale font-semibold" : ""}>
                    {Math.round(r.load)}%{r.load > 85 ? " ⚠" : ""}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-mute mt-3">
        Derived live from events + physical samples — includes the in-progress match. Load flag &gt; 85% suggests rotation.
        Physical prefers CV once validated, else Catapult.
      </p>
    </div>
  );
}

function MatchTab({ id }: { id: string | null }) {
  const world = useStore((s) => s.world);
  const m = world.season.find((x) => x.id === id) ?? [...world.season].reverse().find((x) => x.summary);
  if (!m?.summary) return <p className="text-mute py-6">No finished match selected yet.</p>;
  const s = m.summary;
  const moments = m.events
    .filter((e) => (e.goal || (e.action === "Shot" && (e.xg ?? 0) > 0.25)) && e.status !== "rejected")
    .slice(0, 10);
  const deltas = physicalDelta(m);
  return (
    <div className="grid lg:grid-cols-[1fr_340px] gap-8">
      <div>
        <SectionTitle>
          MD{m.md} · {m.ha === "H" ? `PSGC ${m.score[0]}–${m.score[1]} ${m.opp}` : `${m.opp} ${m.score[1]}–${m.score[0]} PSGC`}
        </SectionTitle>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Tile label="xG" value={`${s.xg} — ${s.xga}`} sub="PSGC model" />
          <Tile label="Possession" value={`${s.poss}%`} sub={m.status === "reconciled" ? "CV-reconciled" : "tagged-event share"} />
          <Tile label="PPDA" value={s.ppda} sub={m.status === "reconciled" ? "CV-refined" : "approx. from events"} />
          <Tile label="Field tilt" value={`${s.tilt}%`} />
        </div>
        <Kicker>Us vs them</Kicker>
        <VsRow metric="Shots" us={s.shots} them={s.shotsA} opp={m.opp} />
        <VsRow metric="xG" us={s.xg} them={s.xga} opp={m.opp} />
        <VsRow metric="Possession %" us={s.poss} them={100 - s.poss} opp={m.opp} />
        <Kicker>Key moments</Kicker>
        <div className="flex flex-col">
          {moments.map((e) => (
            <div key={e.id} className="flex items-center gap-3 py-2 border-b border-hairline-soft text-sm">
              <span className="text-stone w-8">{e.min}&apos;</span>
              <span className={e.team === "them" ? "text-sale" : ""}>
                {e.goal ? "⚽ GOAL — " : "Shot — "}
                {e.team === "us" ? `#${e.player}` : m.opp}
                {e.xg ? ` (xG ${e.xg.toFixed(2)})` : ""} · z{e.zone}
              </span>
              <span className="ml-auto text-[10px] uppercase text-stone">{e.source}</span>
            </div>
          ))}
          {!moments.length && <p className="text-xs text-mute">No high-value moments tagged.</p>}
        </div>
      </div>
      <div>
        <Kicker>Data status</Kicker>
        <div className="bg-cloud rounded-card p-4 text-sm">
          {m.status === "reconciled" && m.reconciliation ? (
            <>
              <p className="font-semibold text-success mb-1">CV ✓ reconciled (v2)</p>
              <p className="text-charcoal">
                D+1 changed the numbers: +{m.reconciliation.backfilled} events backfilled,{" "}
                {m.reconciliation.zoneCorrected} zones corrected, {m.reconciliation.rejected} rejected.
              </p>
            </>
          ) : (
            <>
              <p className="font-semibold mb-1">Event-based (v1)</p>
              <p className="text-charcoal">
                CV D+1 pending — zones and missed events will be reconciled ~24h after the match.{" "}
                <Link href="/platform?view=post" className="underline">Run the sequence →</Link>
              </p>
            </>
          )}
        </div>
        {deltas.length > 0 && (
          <>
            <Kicker>CV vs Catapult distance</Kicker>
            <div className="text-sm">
              {deltas.slice(0, 8).map((d) => (
                <div key={d.n} className="flex justify-between py-1 border-b border-hairline-soft">
                  <span className="text-mute">#{d.n}</span>
                  <span>
                    {d.catKm} → {d.cvKm} km{" "}
                    <b className={Math.abs(d.deltaPct) > 5 ? "text-sale" : "text-success"}>
                      {d.deltaPct > 0 ? "+" : ""}
                      {d.deltaPct}%
                    </b>
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
        <Kicker>Export</Kicker>
        <button className="rounded-pill px-5 py-2.5 text-[15px] font-medium bg-cloud text-stone cursor-not-allowed" title="Branded export lands with the Scout v5 export pipeline (Phase 2.3)">
          Branded PDF — Scout v5 pipeline
        </button>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [tab, setTab] = useState<Tab>("season");
  const [matchId, setMatchId] = useState<string | null>(null);
  const pick = (id: string) => {
    setMatchId(id);
    setTab("match");
  };
  return (
    <div className="py-6 pb-12">
      <TabBar
        tabs={[
          ["season", "Season"],
          ["team", "Team Style"],
          ["players", "Players"],
          ["match", "Match Report"],
        ]}
        active={tab}
        onSelect={setTab}
        right={<span className="text-xs text-stone">provenance: collector · catapult · cv — xG = PSGC model, never mixed</span>}
      />
      <div className="mt-5">
        {tab === "season" && <SeasonTab onPick={pick} />}
        {tab === "team" && <TeamTab />}
        {tab === "players" && <PlayersTab />}
        {tab === "match" && <MatchTab id={matchId} />}
      </div>
    </div>
  );
}
