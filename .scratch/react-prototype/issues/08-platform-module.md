# Platform module: setup, collector, post

Type: task
Status: resolved
Labels: wayfinder:task
Blocked by: 06

## Question

Port `df-platform.html`'s setup, collector, and post (D+1 status) views onto the shared store: phase stepper (pre/live/post), `Pitch.tsx` (shared SVG — zone grid 3×6, dots, heat layers as props), `PlayerGrid`/`ActionPad`/`EventFeed`/`SpeechBar` (simulated speech, `parseSpeech` port), match clock, event tagging <2s per event. Parity with the HTML collector, no flicker (the whole point of the React rebuild).
