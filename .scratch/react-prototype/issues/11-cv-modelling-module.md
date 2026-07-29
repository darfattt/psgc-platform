# CV modelling module

Type: task
Status: resolved
Labels: wayfinder:task
Blocked by: 06

## Question

Port `df-cv-modelling.html` as `/cv` per `CV-MODELLING-PLAN.md`: pipeline stages view, data-model tab, heatmaps (+ CV-vs-Catapult physical validation), frame inspector. Wire the D+1 act into the shared world: "processing" the finished match flips its status, backfills/corrects events (per the accepted data model), and the dashboard reflects it. The demo interaction shape (instant vs timed) is a fog item — record the choice when resolving.

## Answer

`web/app/cv/page.tsx` + `lib/tracking.ts` (deterministic 60 s / 10 fps tracking sample, occupancy grid, nearest-player pitch control v1, convex-hull shape metrics — tested). Tabs: Pipeline (9 medallion stages + **Run D+1 button** dispatching `RUN_CV` — flips the shared world, dashboard badge included), Data Model (the four grains), Heatmaps (+ CV-vs-Catapult validation with ±5% flags), Frame Inspector (play/seek, hulls, control share, width/depth). **Fog resolved:** D+1 demo = button-triggered — instant in the CV pipeline tab, 2.6 s simulated run in the platform post view.
