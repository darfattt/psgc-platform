# DF Football Platform — CV Data Modelling Plan (D+1 Sequence)

**Companion to `df-cv-modelling.html` (prototype) · 29 July 2026**
The computer-vision sequence runs the day after the match (D+1, ~24h): the wide-view recording becomes tracking data, auto-detected events, and derived spatial models — then reconciles with the matchday Collector/Catapult dataset.

## 1. Position in the platform

Matchday is served by the Data Collector + Catapult (near-live). Video is deliberately **not** in the live path — it enters this D+1 sequence. That decision keeps matchday simple/robust and gives the CV pipeline a full batch window on cheap compute.

## 2. Pipeline (medallion, mirrors Scout v5)

| Stage | Layer | What | Stack candidates |
|---|---|---|---|
| 1 | input | Full-match wide-view video upload (storage bucket) | fixed camera, 1080p+, 25/30 fps |
| 2 | bronze | Detection: players + ball per frame | YOLO-class detector, fine-tuned on own footage |
| 3 | bronze | Tracking: identity across frames | ByteTrack/BoT-SORT-class tracker |
| 4 | silver | Homography: pixel → pitch metres | keypoint pitch calibration (fixed camera = calibrate once per venue) |
| 5 | silver | Team assignment + player identity | kit-color clustering, number OCR assist, lineup prior from Pre-Match config |
| 6 | gold | Auto event detection (pass/carry/shot/press/run) from tracks | rule-based first, learned later |
| 7 | gold | Reconciliation vs Collector events | time-window + player matching; zone correction, backfill, audit table |
| 8 | gold | Derived models: heatmaps, pitch control, physical validation | see §4 |
| 9 | serve | Upsert to Supabase; Dashboard refresh; scout-engine access | parquet in bucket + aggregates in Postgres |

Realistic budget: ~1–3 h GPU per match at 10 fps effective sampling — comfortably inside the 24h window with a job queue. Start at 10 fps (downsample); raise only when a model needs it.

## 3. Data model (as prototyped in the Data Model tab)

- **`tracking_frames`** — match_id, frame_no, ts_ms, entity (player|ball), team, x, y (metres), speed_kmh, confidence. ~1.2M rows/match at 10 fps → store as parquet per match in the bucket, load aggregates only into Postgres. Partitioned per match.
- **`cv_events`** — auto-detected events with source='cv' and model_version. Never overwrites Collector events.
- **`event_reconciliation`** — the audit trail: matched / zone_corrected / backfilled / rejected, with time and zone deltas. This is what makes the tablet data trustworthy over time (it also *measures the analyst's accuracy*, which feeds back into Collector UX).
- **`physical_derived`** — CV-computed distance/HSR/sprints/top speed per player, with `vs_catapult_pct`: an independent check on the GPS feed. Disagreement > ~5% flags a sensor or calibration issue.

Provenance rule (inherited from Scout v5): collector ≠ catapult ≠ cv — tagged on every row, never mixed silently.

## 4. Derived modelling layers (build order)

1. **Occupancy heatmaps** (prototyped) — per player/team, per phase (in/out of possession). Cheap, immediately useful for coaches; also validates tracking quality visually.
2. **Physical validation** (prototyped in Heatmaps tab) — CV vs Catapult per player. Doubles as pipeline QA.
3. **Pitch control** (prototyped) — v1 nearest-player → v2 Voronoi + velocity intercept → v3 probabilistic (Spearman-style). Foundation for space/value models.
4. **Team shape metrics** — width/depth/compactness lines over time (prototyped in Frame Inspector), defensive line height, press distance-to-ball.
5. **Possession value (xT-class)** — action value from position transitions; becomes the **Player Impact rating** input for Scout v5 Phase 4.
6. **Learned event detection** — replace rule-based cv_events once enough reconciled matches exist as training labels (the reconciliation table is the label source — that's the flywheel).

## 5. Phased build

- **Phase A (validate feasibility, ~2–4 weeks):** one recorded match → detection + tracking + homography offline in the lab (Streamlit). Output: tracking parquet + heatmaps. Manual QA against the video.
- **Phase B (productionize):** job queue (upload → GPU worker → Supabase), `tracking_frames`/`cv_events` grains, reconciliation v1, Dashboard D+1 refresh hook.
- **Phase C (models):** pitch control v1–v2, shape metrics, physical validation dashboards.
- **Phase D (value models):** xT-style possession value; feed Scout v5 Player Impact; begin learned event detection from reconciliation labels.

## 6. Risks & guardrails

- **Identity swaps** are the hardest CV problem (occlusions in crowds/set pieces). Mitigate: fixed high vantage camera, lineup priors, human spot-check UI in the lab for low-confidence segments.
- **Calibration drift** — recalibrate homography per venue, verify with pitch-line reprojection error each match.
- **Don't ship raw CV numbers to coaches** until physical validation vs Catapult is stable (±5%) across 3+ matches.
- **Licensing is not an issue here** (own camera, own data) — this is the platform's true first-party data asset; still keep player data private under club policy.
