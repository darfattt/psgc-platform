"use client";
/**
 * AI Tactical Board — smartboard. Coaches draw (pen/arrow/zone), drag players,
 * tap players/zones for detail; the AI read interprets the ink against live data.
 */
import { useRef } from "react";
import { HeatLayer, Pitch, PlayerDots, ZoneGrid } from "@/components/pitch/Pitch";
import { Insight, Kicker, PillButton, StatLine, Tile, VsRow } from "@/components/ui/primitives";
import { insights, readBoard } from "@/lib/insights";
import { SQUAD, agg, focusMatch, zoneAt, zoneCol, zoneRect, zoneRow } from "@/lib/sim";
import { useStore, type BoardSel } from "@/lib/store";
import type { InsightCard, Shape } from "@/lib/types";
import { useState } from "react";

const TOOLS = [
  ["select", "⌖", "Select"],
  ["move", "✥", "Move players"],
  ["pen", "✎", "Pen"],
  ["arrow", "➔", "Arrow"],
  ["zone", "▦", "Zone"],
] as const;
const COLORS = ["#1151ff", "#d30005", "#007d48", "#111111"];

function shapeSvg(s: Shape, i: number) {
  if (s.type === "pen")
    return <polyline key={i} points={s.points.map((p) => p.join(",")).join(" ")} fill="none" stroke={s.color} strokeWidth="0.7" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />;
  if (s.type === "arrow") {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const hx = s.x2 - ux * 3, hy = s.y2 - uy * 3;
    return (
      <g key={i} opacity="0.9">
        <line x1={s.x1} y1={s.y1} x2={hx} y2={hy} stroke={s.color} strokeWidth="0.8" strokeLinecap="round" />
        <polygon points={`${s.x2},${s.y2} ${hx - uy * 1.6},${hy + ux * 1.6} ${hx + uy * 1.6},${hy - ux * 1.6}`} fill={s.color} />
      </g>
    );
  }
  const r = zoneRect(s.z);
  return <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={s.color} fillOpacity="0.2" stroke={s.color} strokeWidth="0.4" />;
}

function SelPanel({ sel }: { sel: BoardSel }) {
  const world = useStore((s) => s.world);
  const m = focusMatch(world)!;
  if (!sel)
    return <p className="text-sm text-mute">Tap a player or a zone on the board — stats, heatmap and physical info show here.</p>;
  const evs = m.events.filter((e) => e.status !== "rejected");
  if (sel.type === "p") {
    const p = SQUAD.find((x) => x.n === sel.id)!;
    const mine = evs.filter((e) => e.team === "us" && e.player === p.n);
    const counts: Record<string, number> = {};
    for (const e of mine) counts[e.action] = (counts[e.action] ?? 0) + 1;
    const xg = mine.filter((e) => e.action === "Shot").reduce((s, e) => s + (e.xg ?? 0), 0);
    const ph = m.physical[p.n]?.catapult;
    return (
      <div>
        <div className="font-semibold mb-1">
          #{p.n} {p.name} · {p.pos}
        </div>
        <StatLine label="Involvements" value={mine.length} />
        {Object.entries(counts).map(([a, c]) => (
          <StatLine key={a} label={a} value={c} />
        ))}
        {xg > 0 && <StatLine label="xG" value={xg.toFixed(2)} />}
        {ph && (
          <>
            <Kicker>Physical · Catapult (near-live)</Kicker>
            <StatLine label="Distance" value={`${ph.distKm.toFixed(1)} km`} />
            <StatLine label="Sprints" value={ph.sprints} />
            <StatLine label="Top speed" value={`${ph.topSpeed.toFixed(1)} km/h`} />
            <StatLine
              label="Load"
              value={<span className={ph.load > 85 ? "text-sale" : "text-success"}>{Math.round(ph.load)}%</span>}
            />
          </>
        )}
        <p className="text-xs text-mute mt-2">Heatmap now shows only {p.name}&apos;s tagged actions.</p>
      </div>
    );
  }
  const z = sel.id;
  const us = evs.filter((e) => e.team === "us" && e.zone === z);
  const th = evs.filter((e) => e.team === "them" && e.zone === z);
  const counts: Record<string, number> = {};
  for (const e of us) counts[e.action] = (counts[e.action] ?? 0) + 1;
  const who: Record<string, number> = {};
  for (const e of us) {
    const nm = SQUAD.find((x) => x.n === e.player)?.name ?? "?";
    who[nm] = (who[nm] ?? 0) + 1;
  }
  const third = ["own", "own", "build-up", "build-up", "final", "final"][zoneRow(z)];
  const side = ["left", "center", "right"][zoneCol(z)];
  return (
    <div>
      <div className="font-semibold mb-1">
        Zone {z} · {third} third {side}
      </div>
      <StatLine label="Our actions" value={us.length} />
      <StatLine label={`${m.opp} actions`} value={th.length} />
      {Object.entries(counts).map(([a, c]) => (
        <StatLine key={a} label={a} value={c} />
      ))}
      {Object.keys(who).length > 0 && (
        <>
          <Kicker>Most active here</Kicker>
          {Object.entries(who).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, c]) => (
            <StatLine key={n} label={n} value={c} />
          ))}
        </>
      )}
    </div>
  );
}

export function BoardView() {
  const world = useStore((s) => s.world);
  const { tool, color, shapes, posOver, sel, heatOn } = useStore((s) => s);
  const setTool = useStore((s) => s.setTool);
  const setColor = useStore((s) => s.setColor);
  const addShape = useStore((s) => s.addShape);
  const undoShape = useStore((s) => s.undoShape);
  const clearBoard = useStore((s) => s.clearBoard);
  const setPosOver = useStore((s) => s.setPosOver);
  const setSel = useStore((s) => s.setSel);
  const setHeat = useStore((s) => s.setHeat);
  const toast = useStore((s) => s.toast);

  const [aiCards, setAiCards] = useState<InsightCard[] | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drawing = useRef<{ pen?: [number, number][]; arrow?: { x1: number; y1: number }; dragP?: number } | null>(null);
  const [preview, setPreview] = useState<Shape | null>(null);

  const m = focusMatch(world);
  if (!m || (!m.events.length && m.status === "pre")) {
    // pre-match board: formation talk without data
  }
  if (!m) return <p className="text-mute py-8">No match in focus yet.</p>;

  const a = agg(m);
  const pt = (e: React.PointerEvent): [number, number] => {
    const svg = svgRef.current!;
    const r = svg.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 68, ((e.clientY - r.top) / r.height) * 105];
  };

  const onDown = (e: React.PointerEvent) => {
    const [x, y] = pt(e);
    (e.target as Element).setPointerCapture?.(e.pointerId);
    if (tool === "pen") drawing.current = { pen: [[x, y]] };
    else if (tool === "arrow") drawing.current = { arrow: { x1: x, y1: y } };
    else if (tool === "zone") {
      addShape({ type: "zone", color, z: zoneAt(x, y) });
      setAiCards(null);
    } else if (tool === "move") {
      const target = (e.target as Element).closest("[data-player]");
      if (target) drawing.current = { dragP: +(target.getAttribute("data-player") ?? 0) };
    }
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const [x, y] = pt(e);
    if (drawing.current.pen) {
      drawing.current.pen.push([x, y]);
      setPreview({ type: "pen", color, points: [...drawing.current.pen] });
    } else if (drawing.current.arrow) {
      setPreview({ type: "arrow", color, ...drawing.current.arrow, x2: x, y2: y });
    } else if (drawing.current.dragP) {
      setPosOver(drawing.current.dragP, [Math.max(1, Math.min(67, x)), Math.max(1, Math.min(104, y))]);
    }
  };
  const onUp = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const [x, y] = pt(e);
    if (drawing.current.pen && drawing.current.pen.length > 2) addShape({ type: "pen", color, points: drawing.current.pen });
    else if (drawing.current.arrow) {
      const { x1, y1 } = drawing.current.arrow;
      if (Math.hypot(x - x1, y - y1) > 3) addShape({ type: "arrow", color, x1, y1, x2: x, y2: y });
    }
    drawing.current = null;
    setPreview(null);
    setAiCards(null);
  };

  return (
    <div className="grid lg:grid-cols-[56px_1fr_320px] gap-4 pb-10">
      {/* tools */}
      <div className="flex lg:flex-col gap-1.5">
        {TOOLS.map(([t, icon, label]) => (
          <button
            key={t}
            title={label}
            onClick={() => setTool(t)}
            className={`rounded-pill w-11 h-11 text-lg border transition-colors ${
              tool === t ? "bg-ink text-canvas border-ink" : "bg-cloud border-transparent hover:border-ink"
            }`}
          >
            {icon}
          </button>
        ))}
        <div className="lg:mt-2 flex lg:flex-col gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              aria-label={`color ${c}`}
              className={`rounded-pill w-7 h-7 mx-auto border-2 ${color === c ? "border-ink" : "border-transparent"}`}
              style={{ background: c }}
            />
          ))}
        </div>
        <button title="Undo" onClick={() => { undoShape(); setAiCards(null); }} className="rounded-pill w-11 h-11 bg-cloud hover:border-ink border border-transparent">
          ↩
        </button>
        <button title="Clear board" onClick={() => { clearBoard(); setAiCards(null); toast("Board cleared"); }} className="rounded-pill w-11 h-11 bg-cloud text-sale hover:border-sale border border-transparent">
          ✕
        </button>
      </div>

      {/* pitch */}
      <div>
        <div
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          className={tool !== "select" ? "cursor-crosshair" : ""}
        >
          <Pitch svgRef={svgRef}>
            <ZoneGrid
              labels={false}
              selected={sel?.type === "z" ? sel.id : null}
              onZone={tool === "select" ? (z) => setSel(sel?.type === "z" && sel.id === z ? null : { type: "z", id: z }) : undefined}
            />
            {heatOn && <HeatLayer events={m.events} player={sel?.type === "p" ? sel.id : null} />}
            <PlayerDots
              match={m}
              posOver={posOver}
              selected={sel?.type === "p" ? sel.id : null}
              onPlayer={tool === "select" ? (n) => setSel(sel?.type === "p" && sel.id === n ? null : { type: "p", id: n }) : undefined}
            />
            {shapes.map(shapeSvg)}
            {preview && shapeSvg(preview, -1)}
          </Pitch>
        </div>
        <div className="flex items-center gap-4 mt-2 text-sm">
          <span className="text-mute">{m.lineup.formation}</span>
          <label className="flex items-center gap-1.5 text-mute cursor-pointer">
            <input type="checkbox" checked={heatOn} onChange={(e) => setHeat(e.target.checked)} className="accent-ink" />
            heat layer
          </label>
          <PillButton
            className="ml-auto"
            onClick={() => {
              setAiCards(readBoard(m, shapes, posOver, m.lineup.formation));
              toast(`✦ AI read ${shapes.length + Object.keys(posOver).length} annotation(s) against live data`);
            }}
          >
            ✦ Read the board
          </PillButton>
        </div>
        {aiCards && (
          <div className="flex flex-col gap-2 mt-3">
            {aiCards.map((c, i) => (
              <Insight key={i} card={c} />
            ))}
          </div>
        )}
      </div>

      {/* side panel */}
      <div>
        <div className="grid grid-cols-2 gap-2">
          <Tile label="Possession" value={`${Math.round(m.possUs)}%`} sub={`them ${Math.round(100 - m.possUs)}% · tagged share`} />
          <Tile label="Shots" value={a.shotsUs.length} sub={`them ${a.shotsTh.length}`} />
          <Tile label="xG (PSGC model)" value={a.xgUs.toFixed(2)} sub={`them ${a.xgTh.toFixed(2)}`} />
          <Tile label="Recoveries" value={a.rec} sub={`${a.rec >= a.losses ? "+" : ""}${a.rec - a.losses} vs losses`} />
        </div>
        <Kicker>Board detail</Kicker>
        <div className="bg-canvas border border-hairline-soft rounded-card p-3">
          <SelPanel sel={sel} />
        </div>
        <Kicker>Live insights</Kicker>
        <div className="flex flex-col gap-2">
          {insights(m).map((c, i) => (
            <Insight key={i} card={c} />
          ))}
          {!insights(m).length && <p className="text-xs text-mute">Insights appear as events accumulate…</p>}
        </div>
        <Kicker>Us vs them</Kicker>
        <VsRow metric="Shots" us={a.shotsUs.length} them={a.shotsTh.length} opp={m.opp} />
        <VsRow metric="xG" us={+a.xgUs.toFixed(2)} them={+a.xgTh.toFixed(2)} opp={m.opp} />
        <VsRow metric="Possession %" us={Math.round(m.possUs)} them={Math.round(100 - m.possUs)} opp={m.opp} />
        <VsRow metric="Box entries" us={a.finalThird} them={a.entries.length} opp={m.opp} />
      </div>
    </div>
  );
}
