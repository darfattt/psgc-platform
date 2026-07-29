"use client";
/**
 * Data Collector — the tablet surface. Tag = player → zone → action (any order),
 * commit on the third pick; speech is the hands-free channel. Parity: df-platform.html.
 */
import { useRef, useState } from "react";
import { Pitch, ZoneGrid } from "@/components/pitch/Pitch";
import { Kicker } from "@/components/ui/primitives";
import { SQUAD, liveMatch, parseSpeech } from "@/lib/sim";
import { useStore } from "@/lib/store";

const SAMPLES = ["9 shot 14", "egy cross 16", "6 recovery 8", "saddil dribble 15", "2 tackle 6", "10 key pass 14"];

export function CollectorView() {
  const world = useStore((s) => s.world);
  const draft = useStore((s) => s.draft);
  const setDraft = useStore((s) => s.setDraft);
  const clearDraft = useStore((s) => s.clearDraft);
  const dispatch = useStore((s) => s.dispatch);
  const toast = useStore((s) => s.toast);
  const [speech, setSpeech] = useState("");
  const [rec, setRec] = useState(false);
  const sampleIdx = useRef(0);

  const m = liveMatch(world);
  if (!m) return <p className="text-mute py-8">No live match — kick off from Pre-Match first.</p>;

  const commit = (p: number | null, z: number | null, a: string | null) => {
    if (p == null || z == null || a == null) return;
    dispatch({ type: "TAG", player: p, action: a, zone: z });
    clearDraft();
    toast(`${Math.floor(m.clockSec / 60)}' — #${p} ${a} · z${z}`);
  };

  const pick = (patch: Partial<typeof draft>) => {
    const d = { ...draft, ...patch };
    setDraft(patch);
    commit(d.p, d.z, d.a);
  };

  const runSpeech = (phrase?: string) => {
    const text = phrase ?? SAMPLES[sampleIdx.current++ % SAMPLES.length];
    setRec(true);
    setSpeech("");
    let i = 0;
    const iv = setInterval(() => {
      setSpeech(text.slice(0, ++i));
      if (i >= text.length) {
        clearInterval(iv);
        setRec(false);
        const parsed = parseSpeech(SQUAD, m.actionSet, text);
        if (!parsed) return toast('Could not parse — format: "<player> <action> <zone>"');
        dispatch({ type: "TAG", player: parsed.player, action: parsed.action, zone: parsed.zone ?? 0, via: "speech" });
        setSpeech("");
        toast(`🎙 #${parsed.player} ${parsed.action}${parsed.zone ? " · z" + parsed.zone : ""}`);
      }
    }, 40);
  };

  const feed = [...m.events].filter((e) => e.source === "collector").slice(-14).reverse();

  return (
    <div className="grid lg:grid-cols-[240px_1fr_300px] gap-6 pb-10">
      {/* players */}
      <div>
        <Kicker>Player {draft.p ? `· #${draft.p}` : ""}</Kicker>
        <div className="grid grid-cols-3 lg:grid-cols-2 gap-1.5">
          {m.lineup.starters.map((n) => {
            const p = SQUAD.find((x) => x.n === n)!;
            const on = draft.p === n;
            return (
              <button
                key={n}
                onClick={() => pick({ p: on ? null : n })}
                className={`rounded-card py-2.5 text-center border transition-colors ${
                  on ? "bg-ink text-canvas border-ink" : "bg-cloud border-transparent hover:border-ink"
                }`}
              >
                <div className="font-bold text-lg leading-none">{n}</div>
                <div className={`text-[11px] mt-0.5 ${on ? "text-stone" : "text-mute"}`}>{p.name}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* zones */}
      <div>
        <Kicker>Zone {draft.z ? `· ${draft.z}` : ""} — attacking up</Kicker>
        <Pitch>
          <ZoneGrid selected={draft.z} onZone={(z) => pick({ z: draft.z === z ? null : z })} />
        </Pitch>
        {/* speech bar */}
        <div className="flex items-center gap-2 mt-3">
          <button
            onClick={() => runSpeech()}
            className={`rounded-pill w-11 h-11 shrink-0 text-lg border transition-colors ${
              rec ? "bg-sale text-canvas border-sale" : "bg-ink text-canvas border-ink"
            }`}
            aria-label="Simulate speech tag"
          >
            🎙
          </button>
          <input
            value={speech}
            onChange={(e) => setSpeech(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && speech.trim()) runSpeech(speech.trim());
            }}
            placeholder='Speech (simulated): "9 shot 14" — tap mic or type + Enter'
            className="flex-1 bg-cloud rounded-pill px-4 py-2.5 text-sm outline-none placeholder:text-stone"
          />
        </div>
      </div>

      {/* actions + feed */}
      <div>
        <Kicker>Action {draft.a ? `· ${draft.a}` : ""}</Kicker>
        <div className="flex flex-wrap gap-1.5">
          {m.actionSet.map((a) => {
            const on = draft.a === a;
            return (
              <button
                key={a}
                onClick={() => pick({ a: on ? null : a })}
                className={`rounded-pill px-3 py-1.5 text-[13px] font-medium border transition-colors ${
                  on ? "bg-ink text-canvas border-ink" : "bg-canvas border-hairline hover:border-ink"
                }`}
              >
                {a}
              </button>
            );
          })}
        </div>
        <div className="flex justify-between items-baseline mt-5 mb-1">
          <Kicker>Event feed · {m.events.length}</Kicker>
          <button className="text-xs text-mute underline" onClick={clearDraft}>
            clear draft
          </button>
        </div>
        <div className="flex flex-col gap-1 max-h-[46vh] overflow-y-auto pr-1">
          {feed.map((e) => (
            <div key={e.id} className="flex items-center gap-2 bg-cloud rounded-card px-3 py-1.5 text-[13px]">
              <span className="text-stone w-7">{e.min}&apos;</span>
              <span className={e.team === "them" ? "text-sale" : ""}>
                {e.team === "us" ? `#${e.player}` : m.opp} <b>{e.goal ? "GOAL" : e.action}</b>
                {e.zone ? ` · z${e.zone}` : ""}
              </span>
              <span className="ml-auto text-[10px] uppercase text-stone">{e.via}</span>
              {e.team === "us" && (
                <button className="text-stone hover:text-sale" onClick={() => dispatch({ type: "UNDO_EVENT", id: e.id })} aria-label="Remove event">
                  ✕
                </button>
              )}
            </div>
          ))}
          {!feed.length && <p className="text-xs text-mute">Events land here — tap or speak to tag.</p>}
        </div>
      </div>
    </div>
  );
}
