"use client";
/**
 * Architecture hub — the landing page. Port of df-architecture.html with PSGC naming.
 * Every node is clickable: module nodes route into their feature, non-module nodes
 * open an info panel (role + which phase delivers them). Nothing is dead.
 */
import Link from "next/link";
import { useState } from "react";

type Info = { title: string; kicker: string; body: string; phase: string };

const INFO: Record<string, Info> = {
  collector: {
    title: "Data Collector",
    kicker: "HUMAN INPUT · NEAR-LIVE",
    body: "UI tablet on the bench: the analyst taps player → zone → action (or speaks — '9 shot 14') to capture coaching-relevant events with a timestamp. Target: under 2 seconds per event.",
    phase: "Working module — open Matchday to run it.",
  },
  catapult: {
    title: "Catapult Physical Stats",
    kicker: "AUTOMATED FEED · NEAR-LIVE",
    body: "GPS vests expose distance, sprints, top speed and load via API tokens; polled during the match, full sync post-session. Behind an adapter so a cheaper vendor can slot in.",
    phase: "Simulated in this prototype — the adapter lands with real data (Phase 3).",
  },
  video: {
    title: "Matches / Training Video",
    kicker: "RECORDED · ENTERS D+1 QUEUE",
    body: "Wide-view fixed camera records the full match. Deliberately NOT in the live path — the recording enters the computer-vision sequence ~24h after the match.",
    phase: "Feeds the D+1 CV sequence — see the CV Modelling module.",
  },
  processor: {
    title: "PSGC Data Processor",
    kicker: "MATCHDAY · NEAR-LIVE (NOT 100% REAL-TIME)",
    body: "Merges collector events + Catapult physical into one provenance-tagged matchday dataset and streams it to the bench surfaces every few seconds. At D+1 the CV sequence reconciles and enriches the same dataset.",
    phase: "In this prototype: the shared world in lib/ — one store all modules read.",
  },
};

const MODULES = [
  {
    href: "/platform?view=board",
    title: "AI Tactical Board",
    kicker: "COACHES TEAM · MATCHDAY",
    lines: ["Full-board formation view", "Draw pen · arrows · zones, drag players", "AI reads the annotations against live data"],
  },
  {
    href: "/dashboard",
    title: "Reports Dashboard",
    kicker: "COACHES & MANAGEMENT",
    lines: ["Season · team style · players", "Match reports · load flags", "D+1 refresh flips event-based → reconciled"],
  },
  {
    href: "/cv",
    title: "Data Modelling",
    kicker: "DATA TEAM · D+1",
    lines: ["Tracking data · heatmaps · pitch control", "Physical validation vs Catapult", "D+1 sequence · ~24h after match"],
  },
];

function NodeCard({
  onClick,
  href,
  kicker,
  title,
  lines,
  soft,
  active,
}: {
  onClick?: () => void;
  href?: string;
  kicker: string;
  title: string;
  lines?: string[];
  soft?: boolean;
  active?: boolean;
}) {
  const cls = `block w-full text-left rounded-card border transition-colors cursor-pointer px-4 py-3 ${
    soft
      ? `bg-cloud ${active ? "border-ink" : "border-transparent hover:border-ink"}`
      : "bg-ink text-canvas border-ink hover:bg-charcoal"
  }`;
  const inner = (
    <>
      <div className="text-[10px] font-semibold tracking-wider uppercase text-stone">{kicker}</div>
      <div className="font-semibold text-[17px] leading-snug">{title}</div>
      {lines?.map((l) => (
        <div key={l} className={`text-[12.5px] mt-0.5 ${soft ? "text-mute" : "text-hairline"}`}>
          {l}
        </div>
      ))}
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <button onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

function Lane({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex-1 min-w-[240px]">
      <div className="text-[11px] font-semibold tracking-widest uppercase text-stone border-b border-hairline pb-2 mb-3">
        {label}
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

export default function Hub() {
  const [info, setInfo] = useState<string | null>(null);
  const sel = info ? INFO[info] : null;
  return (
    <div className="py-8">
      <p className="text-[11px] font-semibold tracking-widest uppercase text-stone">Matchday near-live · Video at D+1</p>
      <h1 className="text-[40px] sm:text-[56px] font-semibold uppercase leading-[0.95] tracking-tight mt-1">
        PSGC Platform
      </h1>
      <p className="text-mute mt-2 max-w-xl text-[15px]">
        First-party matchday data: capture on the bench, read on the board, report to management, model at D+1.
        Tap any node — modules open, inputs explain themselves.
      </p>

      <div className="flex flex-col lg:flex-row gap-8 mt-10">
        <Lane label="Input">
          <NodeCard soft active={info === "collector"} onClick={() => setInfo("collector")} kicker="Human input · near-live" title="Data Collector" lines={["UI tablet — analyst on the bench"]} />
          <NodeCard soft active={info === "catapult"} onClick={() => setInfo("catapult")} kicker="Automated feed · near-live" title="Catapult Physical Stats" lines={["API access · polled during the match"]} />
          <NodeCard soft active={info === "video"} onClick={() => setInfo("video")} kicker="Recorded · enters D+1 queue" title="Matches / Training Video" lines={["Wide-view fixed camera"]} />
        </Lane>

        <div className="hidden lg:flex items-center text-hairline text-2xl">→</div>

        <Lane label="Processor">
          <NodeCard
            active={info === "processor"}
            onClick={() => setInfo("processor")}
            kicker="Matchday · near-live"
            title="PSGC Data Processor"
            lines={["Streams to bench surfaces every few seconds", "D+1 upload → computer vision → D+1 refresh"]}
          />
          {sel && (
            <div className="rounded-card border border-ink bg-canvas px-4 py-3">
              <div className="text-[10px] font-semibold tracking-wider uppercase text-stone">{sel.kicker}</div>
              <div className="font-semibold">{sel.title}</div>
              <p className="text-[13.5px] text-charcoal mt-1">{sel.body}</p>
              <p className="text-[12.5px] text-mute mt-2 italic">{sel.phase}</p>
            </div>
          )}
        </Lane>

        <div className="hidden lg:flex items-center text-hairline text-2xl">→</div>

        <Lane label="Output">
          {MODULES.map((m) => (
            <NodeCard key={m.href} href={m.href} kicker={m.kicker} title={m.title} lines={m.lines} />
          ))}
        </Lane>
      </div>

      <div className="mt-section border-t border-hairline pt-4 flex flex-wrap gap-x-8 gap-y-1 text-[12.5px] text-mute">
        <span>Provenance-tagged: collector ≠ catapult ≠ cv</span>
        <span>Live path = tablet + Catapult only — video enters at D+1</span>
        <span>
          Start here: <Link className="underline" href="/platform">run a simulated matchday →</Link>
        </span>
      </div>
    </div>
  );
}
