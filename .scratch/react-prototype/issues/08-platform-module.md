# Platform module: setup, collector, post

Type: task
Status: resolved
Labels: wayfinder:task
Blocked by: 06

## Question

Port `df-platform.html`'s setup, collector, and post (D+1 status) views onto the shared store: phase stepper (pre/live/post), `Pitch.tsx` (shared SVG — zone grid 3×6, dots, heat layers as props), `PlayerGrid`/`ActionPad`/`EventFeed`/`SpeechBar` (simulated speech, `parseSpeech` port), match clock, event tagging <2s per event. Parity with the HTML collector, no flicker (the whole point of the React rebuild).

## Answer

`web/app/platform/page.tsx` + `components/platform/{SetupView,CollectorView,DashView,PostView}.tsx` + shared `components/pitch/Pitch.tsx` (lines/zones/dots/heat as composable SVG layers). Phase stepper gates views (pre: setup+board · live: collector+board+dash · post: post+dash+board). Clock: `WorldClock` in the layout, 1 real s = 30 match s, FT fires automatically at 90'. Collector: any-order player/zone/action draft commits on third pick; simulated speech (typing effect → `parseSpeech`); per-event undo (new `UNDO_EVENT` reducer action, tested). **Fog resolved:** the built-in dash stays as the *bench* view, linking to `/dashboard` (the management surface).
