# NEAR — Live Match Data Digitalization

**Research & brainstorm brief · from the mockup architecture · 29 July 2026**
Companion to Football Scout v5 (`PLAN.md` / `ROADMAP.md`). Where v5 is the *recruitment/scouting* product (Wyscout per-90, post-hoc), NEAR is the *matchday* layer: capturing your own first-party event data pre/during/post match and turning it into live coaching outputs.

---

## 1. The mockup, decoded

Three layers — Input → Processor → Output — with three distinct input modalities:

| Block | What it is | Who uses it |
|---|---|---|
| **Data Collector (UI Tablet)** | Human-operated live event tagger: player list (1–22), pitch location zones, custom action buttons, speech-to-text entry | Analyst on the bench |
| **Catapult Physical Stats (API)** | GPS/wearable feed — distance, sprints, high-speed running, load | Automated |
| **Matches/Training Video (Wide view)** | Fixed wide-angle camera → Computer Vision pipeline (offline/near-live) | Automated, post-match |
| **NEAR Live Data Processor** | Merges tablet events + physical stats + map data into one live stream/store | System core |
| **AI Tactical Board** | Formation view, smart stats, insights | Coaches (live) |
| **Team & Player Reports Dashboard** | Aggregated reports | Coaches & management |
| **Data Modelling** | Raw + CV tracking data for modelling | Data team |

The key architectural insight: **the tablet is the live path, the video/CV is the accurate path.** Live tagging gives you ~instant but coarse events; CV gives you dense, precise tracking but hours later. The processor should treat them as two versions of the truth that reconcile post-match (a "medallion" pattern, same as v5's bronze→silver→gold).

## 2. What exists today (research)

**Live tagging / coding tools.** Hudl Sportscode is the pro standard for video coding; Nacsport is the accessible alternative — both use customizable button panels ("code windows") that an analyst taps live, exactly like your Data Collector concept. Neither is player+zone-first on a tablet the way your mockup is; they're video-timeline-first. The StatsBomb–Hudl integration produces 3,400+ events/match with pressure and 360 positional context — that's the ceiling a manual tagger should not try to match; instead capture *fewer, coaching-relevant* events (shots, chances, presses, transitions, set pieces) with player + zone + timestamp.

**Physical stats.** Catapult exposes data via API tokens (OpenField / Catapult Connect) used by AMS platforms (AthleteMonitoring, Kitman Labs) to pull activity, sprint exposure and workload data; aggregators like Terra also wrap Catapult One. Live intra-session data is available in Catapult's own live software; API pulls are typically per-activity/session — so plan for *periodic polling live (per few minutes)* + *full sync post-session*, and keep an adapter interface so a cheaper GPS vendor can slot in.

**Computer vision.** Camera-first products (Veo and similar) prove the fixed wide-view workflow at club level. Open-source stacks (YOLO-class detectors + trackers, homography/pitch calibration — e.g. BroadTrack for broadcast, GitHub football-tracking projects) make a DIY pipeline feasible: detect players + ball → map pixel coords to pitch coords → derive tracking data. Realistic expectation: **post-match batch processing first**, near-live later. This feeds the Data Modelling output and *verifies/enriches* the tablet events (auto-fill locations, correct timestamps).

**Speech-to-text tagging.** Academic work exists on voice UIs specifically for football event tagging (AVI 2020), and modern streaming ASR (e.g. Speechmatics-class APIs, or on-device Whisper) makes "Azhar shot from zone 14" → structured event viable. Best used as a *secondary* hands-free channel with a confirm step, not the primary input.

**Trend context.** The 2026 analytics stack at clubs is converging on: live dashboards feeding halftime decisions (Catapult cites this explicitly), AI auto-event-detection, and costs of €2k–50k/yr per squad for commercial systems — which is exactly the gap a self-built NEAR fills for an Indonesian club context (BRI Liga 1 target league in v5).

## 3. Pre / During / Post — the workflow the mockup implies

**Pre-match:** load squad + opponent from v5 database; set lineup & formation on the tactical board; define the action set (custom actions per match plan, e.g. "press trigger", "long ball trap"); set match info. Output: matchday config.

**During:** analyst tags events on the tablet (tap player → tap zone → tap action, or speech); Catapult polled for live load/sprint flags; processor streams to the tactical board (formation + live smart stats + AI insights like "70% of their entries come down our left") and to the bench dashboard. Half-time auto-report.

**Post:** full Catapult sync; video uploaded → CV pipeline → tracking data; processor reconciles tablet events with CV (position correction, missed events); generates team & player reports; pushes clean data to the data-modelling store — and into the **v5 `scout-engine`** as a new first-party data source alongside Wyscout/Opta.

## 4. Fit with Football Scout v5

- NEAR becomes **`apps/matchday`** in the v5 monorepo; the processor's clean output lands in the same Supabase (new grain: `match_events`, `player_physical`, `tracking_frames`) — tagged with provenance per the v5 guardrail (NEAR-tagged ≠ Wyscout ≠ CV-derived).
- The AI insight layer reuses the v5 AI stack (Groq primary / Gemini fallback).
- Post-match reports reuse the branded export pipeline (Phase 2.3).
- Design: DESIGN.md applies — monochrome chrome, semantic accents only for data signal; matchday UI leans on large touch targets (44px+ per DESIGN.md AAA rule) since it's used pitch-side on a tablet.

## 5. Build order recommendation

1. **Data Collector prototype** (this deliverable) — the riskiest UX; if tagging isn't fast enough (<2s per event) nothing downstream matters.
2. **Processor + live tactical board** — WebSocket/Supabase-realtime stream; smart stats are simple aggregates first, AI insights second.
3. **Catapult adapter** — API token + polling; mock it until access is confirmed.
4. **Post-match reports** — reuse v5 export.
5. **CV pipeline last** — highest effort; start with open-source detect+homography on wide-view recordings, batch only.

## 6. Open questions to brainstorm

- One analyst or two on the tablet? (Sportscode setups often use a lead + verifier; the UI should support a "review queue".)
- Event taxonomy: start minimal (~12 actions) or mirror Wyscout's? Minimal wins for live speed; CV backfills detail.
- Offline-first? Stadium connectivity is unreliable — the tablet should queue events locally and sync when it can.
- Does the tactical board live on the same tablet or a second screen for the head coach?

---

### Sources

- [Football Analytics in 2026: The Tools Reshaping the Game](https://firsttouchonline.com/football-analytics-in-2026/)
- [Nacsport vs Hudl Sportscode: A Complete Overview](https://www.analysispro.com/nacsport-vs-hudl-sportscode)
- [Nacsport Soccer Video Analysis](https://www.nacsport.com/en-us/soccer-video-analysis.php)
- [Catapult Connect: API integration between OpenField and any AMS](https://www.catapult.com/blog/connect-api-integration-ams)
- [Catapult API Tokens (support doc)](https://support.catapultsports.com/hc/en-us/articles/360002186896-API-Tokens)
- [Importing Catapult Data via API — AthleteMonitoring](https://support.en.athletemonitoring.com/support/solutions/articles/13000099072-importing-catapult-data-api-)
- [Kitman Labs — Catapult GPS sprint exposure & workload](https://www.kitmanlabs.com/blog/sprint-exposure-workload-planning/)
- [Terra — Catapult One API integration](https://tryterra.co/integrations/catapultone)
- [Veo — Football camera systems compared (2026)](https://www.veo.com/article/soccer-camera-systems-compared)
- [BroadTrack: Broadcast Camera Tracking for Soccer (WACV 2025)](https://openaccess.thecvf.com/content/WACV2025/papers/Magera_BroadTrack_Broadcast_Camera_Tracking_for_Soccer_WACV_2025_paper.pdf)
- [Football Tracking with YOLOv5 + OpenCV (open source)](https://github.com/AnshChoudhary/Football-Tracking)
- [A Voice User Interface for football event tagging (AVI 2020)](https://dl.acm.org/doi/10.1145/3399715.3399967)
- [Speechmatics — streaming speech APIs](https://www.speechmatics.com/)
