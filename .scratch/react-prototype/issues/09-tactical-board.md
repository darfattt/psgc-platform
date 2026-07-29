# Tactical board module

Type: task
Status: resolved
Labels: wayfinder:task
Blocked by: 08

## Question

Port the board view: `DrawLayer.tsx` over the shared `Pitch` (pointer events, `touch-action:none`), tools (select/move/pen/arrow/zone, 4 colors, undo/clear), player drag, zone/player selection panels, and the rule-based board read (`aiReadBoard` → `lib/insights.ts`) reading annotations against live match data. 60fps drawing on tablet-class hardware.
