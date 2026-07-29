"use client";
/**
 * Shared SVG pitch — vertical, 68×105 m, attacking up. Zones = 3 cols × 6 rows.
 * Zone grid, heat layers, and player dots compose as props (VERCEL-PLAN structure).
 */
import { FORM_COORDS, SQUAD, zoneRect } from "@/lib/sim";
import type { Match, MatchEvent, Zone } from "@/lib/types";

export function PitchLines() {
  return (
    <>
      <rect x="0" y="0" width="68" height="105" fill="var(--color-cloud)" />
      <rect x="0.4" y="0.4" width="67.2" height="104.2" fill="none" stroke="var(--color-hairline)" strokeWidth="0.5" />
      <line x1="0.4" y1="52.5" x2="67.6" y2="52.5" stroke="var(--color-hairline)" strokeWidth="0.5" />
      <circle cx="34" cy="52.5" r="9.15" fill="none" stroke="var(--color-hairline)" strokeWidth="0.5" />
      {/* boxes: top = opponent goal (we attack up), bottom = ours */}
      <rect x="13.84" y="0.4" width="40.32" height="16.5" fill="none" stroke="var(--color-hairline)" strokeWidth="0.5" />
      <rect x="24.84" y="0.4" width="18.32" height="5.5" fill="none" stroke="var(--color-hairline)" strokeWidth="0.5" />
      <rect x="13.84" y="88.1" width="40.32" height="16.5" fill="none" stroke="var(--color-hairline)" strokeWidth="0.5" />
      <rect x="24.84" y="99.1" width="18.32" height="5.5" fill="none" stroke="var(--color-hairline)" strokeWidth="0.5" />
    </>
  );
}

export function ZoneGrid({
  selected,
  onZone,
  labels = true,
}: {
  selected?: Zone | null;
  onZone?: (z: Zone) => void;
  labels?: boolean;
}) {
  return (
    <>
      {Array.from({ length: 18 }, (_, i) => {
        const z = i + 1;
        const r = zoneRect(z);
        const sel = selected === z;
        return (
          <g key={z} onClick={onZone ? () => onZone(z) : undefined} className={onZone ? "cursor-pointer" : ""}>
            <rect
              x={r.x} y={r.y} width={r.w} height={r.h}
              fill={sel ? "var(--color-info)" : "transparent"}
              fillOpacity={sel ? 0.22 : 0}
              stroke="var(--color-hairline)" strokeOpacity="0.6" strokeWidth="0.25" strokeDasharray="1 1"
            />
            {labels && (
              <text x={r.x + 1.2} y={r.y + 3.4} fontSize="2.6" fill={sel ? "var(--color-info)" : "var(--color-stone)"} fontWeight={sel ? 700 : 500}>
                {z}
              </text>
            )}
          </g>
        );
      })}
    </>
  );
}

/** Translucent per-zone heat from tagged events (optionally one player's). */
export function HeatLayer({ events, player }: { events: MatchEvent[]; player?: number | null }) {
  const counts: Record<number, number> = {};
  for (const e of events) {
    if (e.team !== "us" || e.status === "rejected" || !e.zone) continue;
    if (player && e.player !== player) continue;
    counts[e.zone] = (counts[e.zone] ?? 0) + 1;
  }
  const max = Math.max(1, ...Object.values(counts));
  return (
    <>
      {Object.entries(counts).map(([z, c]) => {
        const r = zoneRect(+z);
        return (
          <rect key={z} x={r.x} y={r.y} width={r.w} height={r.h} fill="var(--color-info)" fillOpacity={0.08 + 0.4 * (c / max)} pointerEvents="none" />
        );
      })}
    </>
  );
}

/** XI dots at formation slots (with board drag overrides). */
export function PlayerDots({
  match,
  posOver = {},
  selected,
  onPlayer,
}: {
  match: Match;
  posOver?: Record<number, [number, number]>;
  selected?: number | null;
  onPlayer?: (n: number) => void;
}) {
  const coords = FORM_COORDS[match.lineup.formation] ?? FORM_COORDS["4-3-3"];
  return (
    <>
      {match.lineup.starters.slice(0, 11).map((n, i) => {
        const p = SQUAD.find((x) => x.n === n);
        const [x, y] = posOver[n] ?? coords[i] ?? [34, 52];
        const sel = selected === n;
        return (
          <g key={n} data-player={n} onClick={onPlayer ? () => onPlayer(n) : undefined} className={onPlayer ? "cursor-pointer" : ""}>
            <circle cx={x} cy={y} r="2.7" fill={sel ? "var(--color-info)" : "var(--color-ink)"} stroke="var(--color-canvas)" strokeWidth="0.5" />
            <text x={x} y={y + 1} fontSize="2.4" fill="var(--color-canvas)" fontWeight="700" textAnchor="middle">
              {n}
            </text>
            <text x={x} y={y + 5.4} fontSize="2.1" fill="var(--color-mute)" fontWeight="600" textAnchor="middle">
              {p?.name}
            </text>
          </g>
        );
      })}
    </>
  );
}

/** Base wrapper: fixed aspect, touch-safe. Children render in pitch coordinates. */
export function Pitch({ children, className = "", svgRef }: { children: React.ReactNode; className?: string; svgRef?: React.Ref<SVGSVGElement> }) {
  return (
    <svg
      ref={svgRef}
      viewBox="0 0 68 105"
      className={`pitch-surface w-full h-auto rounded-card ${className}`}
      style={{ maxHeight: "72vh" }}
    >
      <PitchLines />
      {children}
    </svg>
  );
}
