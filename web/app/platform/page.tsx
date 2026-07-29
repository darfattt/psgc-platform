"use client";
/**
 * Matchday module shell: phase stepper (pre/live/post) + phase-gated view tabs,
 * match clock and kickoff controls — parity with df-platform.html.
 */
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { mmss } from "@/components/WorldClock";
import { CollectorView } from "@/components/platform/CollectorView";
import { BoardView } from "@/components/platform/BoardView";
import { DashView } from "@/components/platform/DashView";
import { PostView } from "@/components/platform/PostView";
import { SetupView } from "@/components/platform/SetupView";
import { PillButton } from "@/components/ui/primitives";
import { focusMatch, liveMatch, preMatch } from "@/lib/sim";
import { useStore } from "@/lib/store";

type View = "setup" | "collector" | "board" | "dash" | "post";
type Phase = "pre" | "live" | "post";

const PHASE_TABS: Record<Phase, { v: View; label: string }[]> = {
  pre: [
    { v: "setup", label: "Pre-Match Setup" },
    { v: "board", label: "Tactical Board" },
  ],
  live: [
    { v: "collector", label: "Data Collector" },
    { v: "board", label: "Tactical Board" },
    { v: "dash", label: "Bench Dashboard" },
  ],
  post: [
    { v: "post", label: "Post-Match / D+1" },
    { v: "dash", label: "Bench Dashboard" },
    { v: "board", label: "Tactical Board" },
  ],
};

function PlatformInner() {
  const params = useSearchParams();
  const world = useStore((s) => s.world);
  const running = useStore((s) => s.running);
  const setRunning = useStore((s) => s.setRunning);
  const dispatch = useStore((s) => s.dispatch);
  const toast = useStore((s) => s.toast);

  const live = liveMatch(world);
  const pre = preMatch(world);
  const phase: Phase = live ? "live" : pre ? "pre" : "post";
  const m = focusMatch(world);

  const deepLink = params.get("view") as View | null;
  const [view, setView] = useState<View>(deepLink ?? PHASE_TABS[phase][0].v);

  // keep the view legal when the phase moves under it (kickoff, FT)
  useEffect(() => {
    if (!PHASE_TABS[phase].some((t) => t.v === view)) setView(PHASE_TABS[phase][0].v);
  }, [phase, view]);

  const clock = live?.clockSec ?? (m?.status !== "pre" && m?.status !== "scheduled" ? 90 * 60 : 0);
  const atFT = !live && phase === "post";

  const kickoffLabel = pre
    ? "Kick Off"
    : live
      ? running
        ? "Pause"
        : live.clockSec === 0
          ? "Kick Off"
          : "Resume"
      : "Full Time";

  const onKickoff = () => {
    if (atFT) return toast("Match finished — see Post-Match");
    if (pre) {
      if (pre.lineup.starters.length < 11) return toast("Need at least 11 starters — see Pre-Match Setup");
      dispatch({ type: "KICKOFF" });
      setRunning(true);
      setView("collector");
      return;
    }
    setRunning(!running);
  };

  return (
    <div>
      {/* utility bar: phase stepper + clock */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4 border-b border-hairline">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
          {(["pre", "live", "post"] as Phase[]).map((p, i) => (
            <span key={p} className="flex items-center gap-2">
              {i > 0 && <span className="text-hairline">—</span>}
              <span className={p === phase ? "text-ink" : "text-stone"}>
                {p === "pre" ? "Pre-Match" : p === "live" ? "Matchday · Near-live" : "Post / D+1"}
              </span>
            </span>
          ))}
        </div>
        <div className="flex items-center gap-3 ml-auto">
          {running && <span className="w-2 h-2 rounded-pill bg-sale animate-pulse" aria-label="live" />}
          <span className="font-semibold tabular-nums text-lg">{mmss(clock)}</span>
          <span className="font-semibold text-lg">
            {m ? `${m.score[0]} — ${m.score[1]}` : "0 — 0"}
          </span>
          <span className="text-sm text-mute hidden sm:inline">PSGC vs {m?.opp ?? "—"}</span>
          <PillButton onClick={onKickoff} disabled={atFT} variant={running ? "secondary" : "primary"}>
            {kickoffLabel}
          </PillButton>
          {live && (
            <PillButton
              variant="secondary"
              onClick={() => {
                dispatch({ type: "SIM_TO_FT" });
                dispatch({ type: "FULLTIME" });
                setRunning(false);
                toast("FULL TIME — head to Post-Match");
              }}
            >
              Sim → FT
            </PillButton>
          )}
        </div>
      </div>

      {/* view tabs for the phase */}
      <div className="flex gap-2 py-3">
        {PHASE_TABS[phase].map((t) => (
          <button
            key={t.v}
            onClick={() => setView(t.v)}
            className={`rounded-pill px-4 py-2 text-sm font-medium transition-colors ${
              view === t.v ? "bg-ink text-canvas" : "bg-cloud text-mute hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {view === "setup" && <SetupView />}
      {view === "collector" && <CollectorView />}
      {view === "board" && <BoardView />}
      {view === "dash" && <DashView />}
      {view === "post" && <PostView />}
    </div>
  );
}

export default function PlatformPage() {
  return (
    <Suspense>
      <PlatformInner />
    </Suspense>
  );
}
