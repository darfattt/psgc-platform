"use client";
/** Pre-match setup: lineup, formation, matchday action set (locks at kickoff). */
import { Chip, Kicker, PillButton, SectionTitle } from "@/components/ui/primitives";
import { Pitch, PlayerDots } from "@/components/pitch/Pitch";
import { DEFAULT_ACTIONS, EXTRA_ACTIONS, FORM_COORDS, preMatch } from "@/lib/sim";
import { useStore } from "@/lib/store";

export function SetupView() {
  const world = useStore((s) => s.world);
  const dispatch = useStore((s) => s.dispatch);
  const toast = useStore((s) => s.toast);
  const m = preMatch(world);
  if (!m) {
    return <p className="text-mute py-8">Matchday config is locked — the match is live or finished.</p>;
  }
  const starters = m.lineup.starters;
  return (
    <div className="grid lg:grid-cols-[1fr_380px] gap-8 pb-10">
      <div>
        <SectionTitle>
          MD{m.md} · vs {m.opp} ({m.ha})
        </SectionTitle>
        <Kicker>Formation</Kicker>
        <div className="flex gap-2 flex-wrap">
          {Object.keys(FORM_COORDS).map((f) => (
            <Chip key={f} active={m.lineup.formation === f} onClick={() => dispatch({ type: "SET_FORMATION", formation: f })}>
              {f}
            </Chip>
          ))}
        </div>
        <Kicker>Squad — tap to toggle starters ({starters.length} selected, first 11 shown on pitch)</Kicker>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {world.squad.map((p) => {
            const on = starters.includes(p.n);
            return (
              <button
                key={p.n}
                onClick={() => dispatch({ type: "TOGGLE_STARTER", n: p.n })}
                className={`rounded-card px-3 py-2 text-left text-sm border transition-colors ${
                  on ? "bg-ink text-canvas border-ink" : "bg-canvas border-hairline text-mute hover:border-ink"
                }`}
              >
                <b>#{p.n}</b> {p.name} <span className={on ? "text-stone" : "text-stone"}>· {p.pos}</span>
              </button>
            );
          })}
        </div>
        <Kicker>Matchday action set</Kicker>
        <div className="flex gap-2 flex-wrap">
          {[...DEFAULT_ACTIONS, ...EXTRA_ACTIONS].map((a) => {
            const on = m.actionSet.includes(a);
            return (
              <Chip
                key={a}
                active={on}
                onClick={() =>
                  dispatch({
                    type: "SET_ACTION_SET",
                    actions: on ? m.actionSet.filter((x) => x !== a) : [...m.actionSet, a],
                  })
                }
              >
                {a}
              </Chip>
            );
          })}
        </div>
        <div className="mt-6">
          <PillButton
            onClick={() => {
              if (starters.length < 11) return toast("Need at least 11 starters");
              dispatch({ type: "KICKOFF" });
              useStore.getState().setRunning(true);
              toast("Kick off — collector is live");
            }}
          >
            Lock config · Kick Off
          </PillButton>
        </div>
      </div>
      <div>
        <Pitch>
          <PlayerDots match={m} />
        </Pitch>
        <p className="text-xs text-mute mt-2">
          Squad + opponent load from the Scout v5 database in the real build; config locks at kickoff.
        </p>
      </div>
    </div>
  );
}
