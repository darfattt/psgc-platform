"use client";
/**
 * Data Modelling — the D+1 CV sequence (port of df-cv-modelling.html, per CV-MODELLING-PLAN.md).
 * Pipeline · Data model · Heatmaps + physical validation · Frame inspector.
 * The tracking sequence is a 60 s CV output sample; reconciliation numbers come from the shared world.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Kicker, PillButton, SectionTitle, Tile } from "@/components/ui/primitives";
import { Pitch } from "@/components/pitch/Pitch";
import { physicalDelta } from "@/lib/selectors";
import { SQUAD } from "@/lib/sim";
import { FRAMES, hull, makeTracking, occupancy, pitchControl, shapeMetrics, speedKmh } from "@/lib/tracking";
import { useStore } from "@/lib/store";

type Tab = "pipeline" | "data" | "heat" | "frames";

const STAGES = [
  ["1 · input", "Full-match wide-view video upload", "fixed camera · 1080p+ · 25/30 fps"],
  ["2 · bronze", "Detection: players + ball per frame", "YOLO-class detector, fine-tuned on own footage"],
  ["3 · bronze", "Tracking: identity across frames", "ByteTrack/BoT-SORT-class tracker"],
  ["4 · silver", "Homography: pixel → pitch metres", "calibrate once per venue (fixed camera)"],
  ["5 · silver", "Team assignment + player identity", "kit-color clustering · number OCR · lineup prior"],
  ["6 · gold", "Auto event detection from tracks", "rule-based first, learned later"],
  ["7 · gold", "Reconciliation vs Collector events", "time-window + player matching · audit table"],
  ["8 · gold", "Derived models: heatmaps · pitch control · physical", "this module's tabs"],
  ["9 · serve", "Upsert to Supabase · dashboard refresh", "parquet in bucket + aggregates in Postgres"],
] as const;

const GRAINS = [
  ["tracking_frames", "match_id · frame_no · ts_ms · entity (player|ball) · team · x, y (m) · speed_kmh · confidence", "~1.2M rows/match @10 fps → parquet per match, aggregates in Postgres"],
  ["cv_events", "auto-detected events · source='cv' · model_version", "never overwrites Collector events"],
  ["event_reconciliation", "matched | zone_corrected | backfilled | rejected · time + zone deltas", "the audit trail — measures analyst accuracy, feeds Collector UX"],
  ["physical_derived", "CV distance/HSR/sprints/top speed per player · vs_catapult_pct", "disagreement > ~5% flags a sensor or calibration issue"],
] as const;

export default function CvPage() {
  const world = useStore((s) => s.world);
  const dispatch = useStore((s) => s.dispatch);
  const toast = useStore((s) => s.toast);
  const [tab, setTab] = useState<Tab>("pipeline");
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const raf = useRef<ReturnType<typeof setInterval> | null>(null);

  const focus = [...world.season].reverse().find((m) => ["cv_pending", "cv_processing", "reconciled"].includes(m.status)) ?? world.season.find((m) => m.status === "reconciled");
  const done = focus?.status === "reconciled";
  const tracking = useMemo(() => makeTracking(7 + (focus?.md ?? 0)), [focus?.md]);

  useEffect(() => {
    if (!playing) return;
    raf.current = setInterval(() => setFrame((f) => (f + 1) % FRAMES), 100);
    return () => {
      if (raf.current) clearInterval(raf.current);
    };
  }, [playing]);

  const heat = useMemo(() => occupancy(tracking.home), [tracking]);
  const heatMax = Math.max(...heat, 1);
  const pc = useMemo(() => pitchControl(tracking, frame), [tracking, frame]);
  const sm = shapeMetrics(tracking.home, frame);
  const deltas = focus ? physicalDelta(focus) : [];

  const statusLine = !focus
    ? "No matchday dataset yet — run a match first."
    : done
      ? `MD${focus.md} vs ${focus.opp} — reconciled (CV ✓)`
      : `MD${focus.md} vs ${focus.opp} — awaiting the D+1 sequence`;

  return (
    <div className="py-6 pb-12">
      <div className="flex gap-2 flex-wrap items-center">
        {(
          [
            ["pipeline", "Pipeline"],
            ["data", "Data Model"],
            ["heat", "Heatmaps"],
            ["frames", "Frame Inspector"],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-pill px-4 py-2 text-sm font-medium transition-colors ${
              tab === t ? "bg-ink text-canvas" : "bg-cloud text-mute hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
        <span className="ml-auto text-xs text-stone">{statusLine}</span>
      </div>

      {tab === "pipeline" && (
        <div className="mt-5 max-w-3xl">
          <SectionTitle>D+1 medallion pipeline</SectionTitle>
          <div className="flex flex-col">
            {STAGES.map(([layer, what, stack], i) => (
              <div key={i} className="flex items-baseline gap-4 py-2.5 border-b border-hairline-soft text-sm">
                <span className="text-[11px] font-semibold uppercase text-stone w-20 shrink-0">{layer}</span>
                <span className="font-medium">{what}</span>
                <span className="ml-auto text-mute text-xs text-right">{stack}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center gap-4">
            {focus?.status === "cv_pending" && (
              <PillButton
                onClick={() => {
                  dispatch({ type: "RUN_CV" });
                  toast("D+1 CV sequence complete — dashboard flipped to CV ✓");
                }}
              >
                Run D+1 sequence for MD{focus.md} (simulated)
              </PillButton>
            )}
            {done && focus?.reconciliation && (
              <p className="text-sm text-mute">
                Last run: {focus.reconciliation.matched} matched · {focus.reconciliation.zoneCorrected} zone-corrected ·{" "}
                {focus.reconciliation.backfilled} backfilled · {focus.reconciliation.rejected} rejected —{" "}
                <Link href="/dashboard" className="underline">see the dashboard</Link>
              </p>
            )}
          </div>
          <p className="text-xs text-mute mt-4">Budget: ~1–3 h GPU per match at 10 fps — comfortably inside the 24 h window.</p>
        </div>
      )}

      {tab === "data" && (
        <div className="mt-5 max-w-3xl">
          <SectionTitle>Grains (Supabase, shared with Scout v5)</SectionTitle>
          {GRAINS.map(([name, cols, note]) => (
            <div key={name} className="py-3 border-b border-hairline-soft">
              <div className="font-mono font-semibold text-[15px]">{name}</div>
              <div className="text-sm text-charcoal mt-0.5">{cols}</div>
              <div className="text-xs text-mute mt-0.5">{note}</div>
            </div>
          ))}
          <p className="text-xs text-mute mt-4">
            Provenance rule: collector ≠ catapult ≠ cv — tagged on every row, never mixed silently.
          </p>
        </div>
      )}

      {tab === "heat" && (
        <div className="mt-5 grid lg:grid-cols-[1fr_360px] gap-8">
          <div>
            <SectionTitle>Occupancy heat — home team, full sequence</SectionTitle>
            <Pitch>
              {heat.map((c, i) => {
                if (!c) return null;
                const cx = 12, gx = i % cx, gy = Math.floor(i / cx);
                return (
                  <rect
                    key={i}
                    x={(gx / cx) * 68}
                    y={(gy / 8) * 105}
                    width={68 / cx}
                    height={105 / 8}
                    fill="var(--color-info)"
                    fillOpacity={0.05 + 0.5 * (c / heatMax)}
                  />
                );
              })}
            </Pitch>
            <p className="text-xs text-mute mt-2">Cheap and immediately useful — also validates tracking quality visually.</p>
          </div>
          <div>
            <SectionTitle>Physical validation</SectionTitle>
            {deltas.length ? (
              <>
                <p className="text-sm text-mute mb-2">CV-derived distance vs Catapult — the independent GPS check.</p>
                {deltas.map((d) => {
                  const p = SQUAD.find((x) => x.n === d.n);
                  const bad = Math.abs(d.deltaPct) > 5;
                  return (
                    <div key={d.n} className="flex items-center justify-between py-1.5 border-b border-hairline-soft text-sm">
                      <span>
                        {p?.name} <span className="text-stone text-xs">#{d.n}</span>
                      </span>
                      <span>
                        {d.catKm} → {d.cvKm} km{" "}
                        <b className={bad ? "text-sale" : "text-success"}>
                          {d.deltaPct > 0 ? "+" : ""}
                          {d.deltaPct}%{bad ? " ⚠" : ""}
                        </b>
                      </span>
                    </div>
                  );
                })}
                <p className="text-xs text-mute mt-2">&gt; ±5% flags a sensor or calibration issue. Don&apos;t ship raw CV numbers to coaches until this is stable across 3+ matches.</p>
              </>
            ) : (
              <p className="text-sm text-mute">
                Run the D+1 sequence first — physical validation compares its output against the Catapult session.
              </p>
            )}
          </div>
        </div>
      )}

      {tab === "frames" && (
        <div className="mt-5 grid lg:grid-cols-[1fr_320px] gap-8">
          <div>
            <SectionTitle>Frame inspector — 60 s CV sample @10 fps</SectionTitle>
            <Pitch>
              {/* pitch control cells */}
              {pc.cells.map((owner, i) => {
                const gx = i % pc.cx, gy = Math.floor(i / pc.cx);
                return (
                  <rect
                    key={i}
                    x={(gx / pc.cx) * 68}
                    y={(gy / pc.cy) * 105}
                    width={68 / pc.cx}
                    height={105 / pc.cy}
                    fill={owner === "home" ? "var(--color-info)" : "var(--color-sale)"}
                    fillOpacity="0.10"
                  />
                );
              })}
              {/* team hull (home) */}
              <polygon
                points={hull(tracking.home.slice(1).map((p) => p[frame])).map((p) => p.join(",")).join(" ")}
                fill="var(--color-info)"
                fillOpacity="0.08"
                stroke="var(--color-info)"
                strokeWidth="0.35"
              />
              {tracking.home.map((p, i) => (
                <circle key={`h${i}`} cx={p[frame][0]} cy={p[frame][1]} r="1.6" fill="var(--color-ink)" stroke="var(--color-canvas)" strokeWidth="0.35" />
              ))}
              {tracking.away.map((p, i) => (
                <circle key={`a${i}`} cx={p[frame][0]} cy={p[frame][1]} r="1.6" fill="var(--color-sale)" stroke="var(--color-canvas)" strokeWidth="0.35" />
              ))}
            </Pitch>
            <div className="flex items-center gap-3 mt-3">
              <PillButton variant="secondary" onClick={() => setPlaying(!playing)}>
                {playing ? "⏸ Pause" : "▶ Play"}
              </PillButton>
              <input
                type="range"
                min={0}
                max={FRAMES - 1}
                value={frame}
                onChange={(e) => setFrame(+e.target.value)}
                className="flex-1 accent-ink"
              />
              <span className="text-sm tabular-nums text-mute w-20 text-right">
                {(frame / 10).toFixed(1)}s / {FRAMES / 10}s
              </span>
            </div>
          </div>
          <div>
            <SectionTitle>Frame metrics</SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              <Tile label="Pitch control" value={`${pc.homeShare}%`} sub="home share · nearest-player v1" />
              <Tile label="Team width" value={`${sm.width} m`} sub="outfield spread" />
              <Tile label="Team depth" value={`${sm.depth} m`} sub="first → last line" />
              <Tile label="Fastest (home)" value={`${Math.max(...tracking.home.map((p) => speedKmh(p, Math.max(1, frame)))).toFixed(1)}`} sub="km/h this frame" />
            </div>
            <Kicker>Roadmap</Kicker>
            <p className="text-sm text-mute">
              Pitch control v1 nearest-player → v2 Voronoi + velocity intercept → v3 probabilistic. Shape metrics feed the
              press/line analysis; possession value (xT-class) becomes Scout v5&apos;s Player Impact input.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
