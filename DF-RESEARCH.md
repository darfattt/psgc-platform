# DF Football Platform — Research & Brainstorm Brief

**Updated 29 July 2026 · supersedes `NEAR-RESEARCH.md`**
Companion to Football Scout v5 (`PLAN.md` / `ROADMAP.md`). Where v5 is the *recruitment/scouting* product (Wyscout per-90, post-hoc), **DF Football Platform** is the *matchday* layer: capturing first-party event data pre/during/post match and turning it into coaching outputs.

> **Status — prototype only.** The HTML files in this folder (`df-platform.html`, `df-dashboard.html`, `df-cv-modelling.html`, `df-architecture.html`) are **throwaway single-file prototypes**: they exist as context, info, and interaction spec for brainstorming — not as production code. The real build is a JS (Next.js/React) app deployed to Vercel — see `VERCEL-PLAN.md`. Nothing in the HTML files should be extended further; they are the reference to port *from*.

---

## 1. Naming & timing (settled decisions)

- Product name: **DF Football Platform**. "Near-live data processor" is a *description* of the processor component — it is near-live, **not 100% real-time**, and was never the product name.
- **Live/near-live path = Data Collector (tablet) + Catapult API only.** Events and physical stats stream to the bench with seconds-level latency.
- **Video is not in the live path.** The wide-view recording enters the **CV sequence at D+1, ~24 hours after the match**: detection → tracking → homography → auto events → reconciliation against the matchday dataset → derived models.
- Tactical board is a **smartboard**: coaches draw and annotate (pen/arrows/zones, drag players) and the AI reads the annotations against the data for insights.

## 2. The architecture (v2, redrawn in `df-architecture.html`)

Input (Data Collector tablet: player list, location zones, custom actions, speech-to-text · Catapult Physical Stats API · wide-view video recording) → **DF Data Processor** (near-live merge, matchday) → Outputs (**AI Tactical Board** for the coaches team · **Reports Dashboard** for coaches & management · **Data Modelling** for the data team, fed by the D+1 CV sequence). Everything lands provenance-tagged (collector ≠ catapult ≠ cv) in the same Supabase as Scout v5, feeding `scout-engine`.

## 3. What exists today (research summary)

**Live tagging / coding tools.** Hudl Sportscode is the pro standard for live video coding; Nacsport the accessible alternative — both are customizable button panels an analyst taps live, but video-timeline-first rather than player+zone-first on a tablet. The StatsBomb–Hudl integration produces 3,400+ events/match — the ceiling a manual tagger should *not* chase. DF captures fewer, coaching-relevant events (shots, chances, presses, transitions, set pieces) with player + zone + timestamp.

**Physical stats.** Catapult exposes data via API tokens (OpenField / Catapult Connect), used by AMS platforms (AthleteMonitoring, Kitman Labs) for activity/sprint/load data; Terra wraps Catapult One. Plan for periodic polling during the match + full sync post-session, behind an adapter interface so a cheaper GPS vendor can slot in.

**Computer vision.** Camera-first products (Veo etc.) prove the fixed wide-view workflow at club level. Open-source stacks (YOLO-class detection, ByteTrack-class tracking, pitch homography — e.g. BroadTrack) make a DIY pipeline feasible as a **batch D+1 job** (~1–3h GPU per match at 10 fps). Details and data model in `CV-MODELLING-PLAN.md`.

**Speech-to-text tagging.** Prior art exists (AVI 2020 voice UI for football tagging); modern streaming ASR makes "9 shot 14" → structured event viable as a secondary hands-free channel with a confirm step.

**Trend context.** Club stacks in 2026 converge on live dashboards for halftime decisions, AI auto-event detection, at €2k–50k/yr per squad commercially — the gap a self-built DF platform fills for the BRI Liga 1 context.

## 4. Pre / During / Post workflow

**Pre-match:** load squad + opponent from the v5 database; set lineup & formation; define the match's custom action set; matchday config locked.
**During (near-live):** analyst tags on the tablet (player → zone → action, or speech); Catapult polled; processor streams to the smartboard tactical board (draw/annotate + AI board read) and dashboard; half-time auto-report.
**Post:** full-time closes the matchday dataset; **D+1** the CV sequence reconciles and enriches it; reports regenerate; clean data flows to `scout-engine`.

## 5. Fit with Football Scout v5

DF becomes `apps/matchday` in the v5 monorepo; new grains `match_events`, `player_physical`, `tracking_frames` join the shared Supabase; AI layer reuses Groq/Gemini; exports reuse the v5 branded pipeline (Phase 2.3); all UI follows `DESIGN.md`.

## 6. Build order

1. Data Collector UX (riskiest — tagging must take <2s per event)
2. Processor + tactical board (Supabase Realtime)
3. Catapult adapter (mock until API access confirmed)
4. Reports dashboard (plan: `DASHBOARD-PLAN.md`)
5. CV D+1 sequence last (plan: `CV-MODELLING-PLAN.md`)

Deployment & JS rebuild plan: **`VERCEL-PLAN.md`**.

## 7. Open questions

One analyst or two on the tablet (lead + verifier)? Minimal (~12 actions) vs full event taxonomy? Offline-first sync for stadium connectivity? Tactical board on the analyst tablet or a second coach-facing screen?

---

### Sources

- [Football Analytics in 2026: The Tools Reshaping the Game](https://firsttouchonline.com/football-analytics-in-2026/)
- [Nacsport vs Hudl Sportscode](https://www.analysispro.com/nacsport-vs-hudl-sportscode)
- [Catapult Connect: API integration](https://www.catapult.com/blog/connect-api-integration-ams)
- [Catapult API Tokens](https://support.catapultsports.com/hc/en-us/articles/360002186896-API-Tokens)
- [Importing Catapult Data via API — AthleteMonitoring](https://support.en.athletemonitoring.com/support/solutions/articles/13000099072-importing-catapult-data-api-)
- [Terra — Catapult One API](https://tryterra.co/integrations/catapultone)
- [Veo — camera systems](https://www.veo.com/article/soccer-camera-systems-compared)
- [BroadTrack (WACV 2025)](https://openaccess.thecvf.com/content/WACV2025/papers/Magera_BroadTrack_Broadcast_Camera_Tracking_for_Soccer_WACV_2025_paper.pdf)
- [Voice UI for football tagging (AVI 2020)](https://dl.acm.org/doi/10.1145/3399715.3399967)
- [Speechmatics — streaming speech APIs](https://www.speechmatics.com/)
