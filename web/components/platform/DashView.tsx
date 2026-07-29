"use client";
/**
 * Bench dashboard — the live in-match view (fog decision: this stays as the bench
 * surface; the full management dashboard lives at /dashboard and links from here).
 */
import Link from "next/link";
import { Kicker, SectionTitle, Tile } from "@/components/ui/primitives";
import { SQUAD, agg, focusMatch } from "@/lib/sim";
import { useStore } from "@/lib/store";

export function DashView() {
  const world = useStore((s) => s.world);
  const m = focusMatch(world);
  if (!m || !m.events.length) return <p className="text-mute py-8">Numbers appear once the match generates events.</p>;
  const a = agg(m);
  const distTot = m.lineup.starters.reduce((s, n) => s + (m.physical[n]?.catapult?.distKm ?? 0), 0);

  return (
    <div className="pb-10">
      <SectionTitle
        right={
          <Link href="/dashboard" className="text-sm underline text-mute hover:text-ink">
            full management dashboard →
          </Link>
        }
      >
        Bench view · MD{m.md} vs {m.opp}
      </SectionTitle>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <Tile label="Score" value={`${m.score[0]} — ${m.score[1]}`} />
        <Tile label="xG for / against" value={`${a.xgUs.toFixed(2)} / ${a.xgTh.toFixed(2)}`} />
        <Tile label="Possession" value={`${Math.round(m.possUs)}%`} sub="tagged-event share" />
        <Tile label="Team distance" value={`${distTot.toFixed(1)} km`} sub="Catapult (sim)" />
        <Tile label="Events captured" value={m.events.length} />
      </div>
      <Kicker>Players — live</Kicker>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead>
            <tr className="text-left text-mute border-b border-hairline">
              <th className="py-2 font-medium">Player</th>
              <th className="font-medium">Inv</th>
              <th className="font-medium">Shots</th>
              <th className="font-medium">xG</th>
              <th className="font-medium">Rec</th>
              <th className="font-medium">Loss</th>
              <th className="font-medium">km</th>
              <th className="font-medium">Spr</th>
              <th className="font-medium">Top</th>
              <th className="font-medium">Load</th>
            </tr>
          </thead>
          <tbody>
            {m.lineup.starters.slice(0, 11).map((n) => {
              const p = SQUAD.find((x) => x.n === n)!;
              const evs = m.events.filter((e) => e.team === "us" && e.player === n && e.status !== "rejected");
              const shots = evs.filter((e) => e.action === "Shot");
              const xg = shots.reduce((s, e) => s + (e.xg ?? 0), 0);
              const ph = m.physical[n]?.catapult;
              const load = ph?.load ?? 0;
              return (
                <tr key={n} className="border-b border-hairline-soft">
                  <td className="py-1.5">
                    {p.name} <span className="text-stone text-xs">#{n} {p.pos}</span>
                  </td>
                  <td>{evs.length}</td>
                  <td>{shots.length}</td>
                  <td>{xg ? xg.toFixed(2) : "—"}</td>
                  <td>{evs.filter((e) => e.action === "Recovery" || e.action === "Interception").length}</td>
                  <td>{evs.filter((e) => e.action === "Loss").length}</td>
                  <td>{ph?.distKm.toFixed(1) ?? "—"}</td>
                  <td>{ph?.sprints ?? "—"}</td>
                  <td>{ph?.topSpeed.toFixed(1) ?? "—"}</td>
                  <td className="w-24">
                    <span className="block h-1.5 rounded-pill bg-hairline-soft overflow-hidden" title={`load ${Math.round(load)}%`}>
                      <i className={`block h-full ${load > 85 ? "bg-sale" : "bg-success"}`} style={{ width: `${Math.round(load)}%` }} />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-mute mt-3">
        Provenance: events = collector (tablet/speech/auto-sim) · physical = Catapult (simulated) · xG = PSGC model.
      </p>
    </div>
  );
}
