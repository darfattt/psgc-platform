"use client";
/**
 * Drives the live match clock: 1 real second = 30 match seconds (90' in 3 min),
 * exactly like df-platform.html. Mounted in the layout so the world keeps
 * playing whichever module is open — the shared-world story.
 */
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { liveMatch } from "@/lib/sim";

export function WorldClock() {
  const running = useStore((s) => s.running);
  const live = useStore((s) => !!liveMatch(s.world));
  const dispatch = useStore((s) => s.dispatch);
  const setRunning = useStore((s) => s.setRunning);
  const world = useStore((s) => s.world);

  // full time fires automatically at 90' (parity with df-platform.html fullTime())
  const clock = liveMatch(world)?.clockSec ?? 0;
  const toast = useStore((s) => s.toast);
  useEffect(() => {
    if (live && clock >= 90 * 60) {
      dispatch({ type: "FULLTIME" });
      setRunning(false);
      toast("FULL TIME — head to Post-Match");
    }
  }, [live, clock, dispatch, setRunning, toast]);

  useEffect(() => {
    if (!running || !live) return;
    const h = setInterval(() => dispatch({ type: "TICK" }), 1000);
    return () => clearInterval(h);
  }, [running, live, dispatch]);

  return null;
}

export const mmss = (s: number) =>
  `${String(Math.floor(Math.min(s, 90 * 60) / 60)).padStart(2, "0")}:${String(Math.min(s, 90 * 60) % 60).padStart(2, "0")}`;
