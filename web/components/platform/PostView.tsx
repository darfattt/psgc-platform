"use client";
/** Post-match: dataset close + the D+1 CV sequence status; running it reconciles the shared world. */
import { useState } from "react";
import Link from "next/link";
import { Kicker, PillButton, SectionTitle, Tile } from "@/components/ui/primitives";
import { useStore } from "@/lib/store";

export function PostView() {
  const world = useStore((s) => s.world);
  const dispatch = useStore((s) => s.dispatch);
  const toast = useStore((s) => s.toast);
  const [cvRunning, setCvRunning] = useState(false);

  const m = [...world.season].reverse().find((x) => ["fulltime", "cv_pending", "cv_processing", "reconciled"].includes(x.status) && x.md >= 6) ?? null;
  const ended = !!m;
  const cvDone = m?.status === "reconciled";

  const steps = [
    { n: "Matchday · Catapult full-session sync", st: ended ? "done" : "wait" },
    { n: "Matchday · analyst event dataset closed", st: ended ? "done" : "wait" },
    { n: "D+1 · wide-view video ingest", st: cvDone ? "done" : cvRunning ? "run" : "wait" },
    { n: "D+1 · CV: detect players + ball (YOLO-class)", st: cvDone ? "done" : cvRunning ? "run" : "wait" },
    { n: "D+1 · CV: pitch homography → tracking coords", st: cvDone ? "done" : cvRunning ? "run" : "wait" },
    { n: "D+1 · reconcile tablet events ↔ CV tracks", st: cvDone ? "done" : "wait" },
    { n: "D+1 · upsert to Supabase (match_events · player_physical · tracking_frames)", st: cvDone ? "done" : "wait" },
  ];

  const runCv = () => {
    if (!m || m.status !== "cv_pending") return;
    setCvRunning(true);
    setTimeout(() => {
      dispatch({ type: "RUN_CV" });
      setCvRunning(false);
      toast("CV reconciliation complete — dataset ready for modelling");
    }, 2600);
  };

  const tab = m?.events.filter((e) => e.via === "tablet" || e.via === "speech").length ?? 0;

  return (
    <div className="grid lg:grid-cols-2 gap-8 pb-10">
      <div>
        <SectionTitle>D+1 sequence</SectionTitle>
        <div className="flex flex-col">
          {steps.map((s) => (
            <div key={s.n} className="flex items-center justify-between py-2.5 border-b border-hairline-soft text-sm">
              <span>{s.n}</span>
              <span
                className={`text-xs font-semibold uppercase ${
                  s.st === "done" ? "text-success" : s.st === "run" ? "text-info animate-pulse" : "text-stone"
                }`}
              >
                {s.st === "run" ? "running…" : s.st}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-5">
          <PillButton onClick={runCv} disabled={!m || m.status !== "cv_pending" || cvRunning}>
            {cvDone ? "✓ D+1 sequence complete" : cvRunning ? "Processing…" : "Run D+1 CV Sequence (simulated)"}
          </PillButton>
        </div>
        {cvDone && (
          <p className="text-sm text-mute mt-4">
            Explore the output in <Link href="/cv" className="underline">Data Modelling</Link> — the{" "}
            <Link href="/dashboard" className="underline">Dashboard</Link> match card has flipped to CV ✓.
          </p>
        )}
      </div>
      <div>
        <SectionTitle>Full-time dataset</SectionTitle>
        {!m ? (
          <p className="text-mute text-sm">Finish the match first — the dataset closes at full time.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Tile label="Full time" value={`${m.score[0]} — ${m.score[1]}`} sub={`xG ${m.summary?.xg.toFixed(2)} — ${m.summary?.xga.toFixed(2)}`} />
              <Tile label="Events captured" value={m.events.length} sub={`${tab} by analyst · ${m.events.filter((e) => e.via === "auto").length} simulated`} />
            </div>
            {cvDone && m.reconciliation ? (
              <>
                <Kicker>What CV changed at D+1</Kicker>
                <p className="text-sm">
                  CV added <b>+{m.reconciliation.backfilled} auto-detected events</b>, corrected{" "}
                  <b>{m.reconciliation.zoneCorrected} zone locations</b>, confirmed {m.reconciliation.matched} and rejected{" "}
                  {m.reconciliation.rejected}. The clean dataset is provenance-tagged and ready for <b>scout-engine</b>.
                </p>
              </>
            ) : (
              <p className="text-sm text-mute mt-4">
                The wide-view recording queues for the D+1 CV sequence (~24h) to backfill locations and auto-detect missed
                events.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
