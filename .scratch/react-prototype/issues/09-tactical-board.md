# Tactical board module

Type: task
Status: resolved
Labels: wayfinder:task
Blocked by: 08

## Question

Port the board view: `DrawLayer.tsx` over the shared `Pitch` (pointer events, `touch-action:none`), tools (select/move/pen/arrow/zone, 4 colors, undo/clear), player drag, zone/player selection panels, and the rule-based board read (`aiReadBoard` → `lib/insights.ts`) reading annotations against live match data. 60fps drawing on tablet-class hardware.

## Answer

`components/platform/BoardView.tsx`: pointer-event DrawLayer over the shared Pitch (`touch-action:none`), tools select/move/pen/arrow/zone + 4 colors + undo/clear, player drag via `posOver` (UI slice — never touches world data), player/zone select panels with Catapult physical, heat toggle, live-insight sidebar, us-vs-them bars, and "Read the board" → `lib/insights.ts readBoard()` (arrows/zones/sketches/moves interpreted against live data + load notes). React state → no innerHTML re-render flicker.
