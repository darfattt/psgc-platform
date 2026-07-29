# Football Scout v5 — Unified Super App Plan

**Goal:** merge three existing scouting apps (`persib-scouting-wyscout`, `scouting-tools`, `scouting-predict-tier`) plus the team/match `PostMatchApp` into one coherent product for football scouting & recruitment analysis — without maintaining three forks of the same logic.

**Author:** planning doc for fatria ananda · **Date:** 30 June 2026 · **Status:** Draft v1 (plan only, no code yet)

---

## 1. The core problem

You have three apps that solve overlapping problems three different ways, plus a separate team/match tool. The real issue isn't features — it's **logic drift**: the same concepts (Wyscout per-90 ingestion, position groups, percentile/z-score benchmarking, role/composite attributes, tier classification, AI reports) are re-implemented in each app and slowly diverge.

The v5 thesis is therefore simple:

> **One analytics engine. One product surface. One lab.**
> Extract the proven Python analytics into a single installable engine that is the single source of truth, then let the web product and an internal Streamlit lab both *import* it instead of re-implementing it.

This is also the natural continuation of what you've already started — `scouting-tools/web` is effectively the web port of `persib-scouting-wyscout`. v5 finishes that migration cleanly.

---

## 2. What you have today

### 2.1 `persib-scouting-wyscout` — the flagship (Streamlit, Python)
The most complete tool. A medallion data pipeline feeding an ML tier model and an AI analyst.

- **Pipeline** (`pipeline/`): Bronze → Silver → Gold medallion layers (raw snapshot → cleaned/enriched + per-90 + vs-teammate → composite score + position-aware tier).
- **Models** (`models/`): XGBoost tier classifier (Elite / Good / Average / Below Average) + SHAP explainability, retrained "dynamic" when stat selection changes.
- **Benchmarking**: re-baselining against a chosen target league (e.g. BRI Liga 1).
- **AI analyst** (`enrichment/`): Groq primary + Gemini fallback, role-aware scouting reports.
- **12 analysis pages** (`page/`): comparison, finder, similarity, scatter, outliers, clustering, regression, league_fit, shoot_analysis, player_details, ai_intelligence, team_analysis.
- **Config-driven roles** (`config/`): position-group presets (AMF/MF/FWD/DEF/FB), composite_attributes, grade_attributes, role_definitions, similarity_presets.
- **Stores**: Supabase (Postgres), ChromaDB (vector similarity), fuzzy matching; data as per-continent/per-league Wyscout CSVs under `data/2025/`.

### 2.2 `scouting-tools` — the web port (Next.js + Supabase)
The productized, shareable version of the flagship.

- **Backend** (`app/`): Python ingest (`ingest.py`, `schema.sql`) loads Wyscout players into a rich Supabase `players` table (full per-90 schema).
- **Web** (`web/`): Next.js 16 / React 19 / Tailwind v4 / TypeScript, TanStack Table, Recharts, groq-sdk, html-to-image export cards.
- **Routes**: players table, player profile (radar, profile bars, full stats, export card), player **analyse** (z-score, role, cluster, peers, scatter, areas-to-improve), scatter-analysis, smart-scouting (talent table, outlier scatter, distribution charts).

### 2.3 `scouting-predict-tier` — the recruitment predictor (Streamlit)
The most *recruitment-specific* logic, and the only one that does cross-league adjustment rigorously.

- **What it does**: scales a player's origin-league per-90 stats by a **league-strength coefficient**, compares to the **actual target-league percentile distribution per position**, outputs a **Fit Score (0–100)** + **Tier (S/A/B/C)**, plus a multi-season trend (±1 tier modifier) and a minutes-based confidence label.
- **Engine** (`src/`): engine, scorer, benchmark, trend, responsibilities, data_loader, viz.
- **Validation**: `validate.py` against 6 labeled samples (currently 4/6) — coefficients are first-pass estimates, editable in-app.

### 2.4 `PostMatchApp.py` — team & match context (Streamlit, Opta)
A *different data grain* (team/match, not player). Worth folding in as the context layer.

- Team advanced metrics: xG/xGA/xGD, xT, PPDA, field tilt, set-piece splits, game control.
- League tables, rankings, xG-by-match, variable scatters, per-match moving averages, branded match reports.

### 2.5 Overlap map

| Capability | persib | scouting-tools | predict-tier | PostMatch |
|---|:--:|:--:|:--:|:--:|
| Wyscout per-90 ingestion | ✅ | ✅ | ✅ | — |
| Position groups & roles | ✅ | ✅ | ✅ | — |
| Percentile / z-score benchmarking | ✅ | ✅ | ✅ | (team) |
| Composite / role attributes | ✅ | ✅ | ✅ (weights) | — |
| ML tier model + explainability | ✅ | (via API) | — | — |
| Similarity / clustering | ✅ | ✅ | — | — |
| **Cross-league strength adjustment** | partial | — | ✅ **unique** | — |
| **Season trend / fit confidence** | — | — | ✅ **unique** | — |
| AI scouting reports | ✅ | ✅ | — | — |
| Export cards / branded reports | — | ✅ | — | ✅ (match) |
| **Team / match grain** | partial | — | — | ✅ **unique** |

**Read:** persib + scouting-tools are the *same product* at different maturity (Streamlit prototype vs web). predict-tier and PostMatch each contribute *unique* capabilities (recruitment fit, team context) that the flagship lacks.

---

## 3. What to borrow from your reference tools

| Tool | What it does well | What to borrow into v5 |
|---|---|---|
| **Twelve** (twelve.football) | Possession-value / on-ball impact ratings; a single comparable player rating; probabilistic models | A **Player Impact rating** that values *actions by how much they move the game*, not just per-90 counts — a headline number above your percentile bars |
| **Gradient Sports** (fc.gradientsports.com) | Role-based style fingerprints; recruitment shortlists; style-fit & similarity | **Role fingerprints** + **team-style fit** scoring (does this player fit *our* system, not just "is he good"); shortlist-driven workflow |
| **SkillCorner** (smarter-scouting guide) | Physical + technical + behavioural metrics fused per role; metrics-by-position | **Role-based metric templates** per position group, and a data model that has **slots for physical / off-ball data** (high-speed runs, sprints, pressing intensity) so you're tracking-data-ready before you buy it |

The common thread across all three (and the SkillCorner guide's explicit thesis): **judge players by role, fuse multiple data sources, and express quality as comparable scores** — which is exactly what your engine already does, extended.

---

## 4. Unified feature set (the v5 modules)

Ten modules, each mapped to where it already exists:

1. **Data & ingestion** — upload Wyscout CSV (player) + Opta/team feeds → validate, normalize (column mapping), upsert to DB. *(from scouting-tools ingest, generalized)*
2. **Benchmark & metrics engine** — per-90, percentiles, z-scores, composite/role attributes, league-strength adjustment, Player Impact rating. *(persib gold layer + predict-tier scorer + Twelve-style rating)*
3. **Player discovery** — finder/filters, smart-scouting tier model + SHAP, outliers, similarity (vector), clustering. *(persib + scouting-tools smart-scouting)*
4. **Player analysis** — profile, radar, percentile bars, role fit, areas-to-improve, peer table, scatter, shooting analysis, season trend. *(scouting-tools analyse + persib pages)*
5. **Recruitment fit** *(headline differentiator)* — cross-league Fit Score (0–100) + Tier (S/A/B/C) + season trend + confidence, against a chosen target league. *(predict-tier, promoted to first-class)*
6. **Team & match context** — team advanced profiles (xG/xT/PPDA/field tilt), opponent analysis, match reports; link player form to team context. *(PostMatch)*
7. **Comparison & head-to-head** — 2-player side-by-side radar, diff table, recommendation. *(persib + predict-tier H2H)*
8. **AI scouting reports** — Groq + Gemini fallback, role-aware, league-relative; **export to branded Word/PDF** matching your current report templates. *(persib enrichment + your docx/pdf outputs)*
9. **Shortlists & recruitment workflow** *(new glue)* — saved lists/boards, notes, tags, pipeline stages, watchlists.
10. **Export & sharing** — social export cards + branded PDF/Word reports. *(scouting-tools export cards + PostMatch reports)*

---

## 5. Recommended architecture & stack (hybrid)

Hybrid means: **keep the Python analytics/ML engine** (your real IP), **standardize on the Next.js + Supabase product** for the shareable surface, and **contain Streamlit to an internal lab** for fast experimentation. All three import one engine package.

```
                         ┌──────────────────────────────┐
                         │   scout-engine (Python pkg)   │  ← single source of truth
                         │  pipeline · models · bench ·  │
                         │  fit · team-metrics · ai      │
                         └───────────────┬──────────────┘
              imports ────────┬──────────┴──────────┬──────── imports
                              ▼                      ▼
                   ┌────────────────────┐  ┌────────────────────┐
                   │  apps/api (FastAPI)│  │  apps/lab (Streamlit)│
                   │  heavy compute,    │  │  rapid metric/model │
                   │  model train/serve │  │  prototyping        │
                   └─────────┬──────────┘  └────────────────────┘
                             ▼
                   ┌────────────────────┐        ┌─────────────────────┐
                   │ apps/web (Next.js)  │◀──────▶│ Supabase (Postgres, │
                   │ product UI          │ reads  │ auth, storage,      │
                   │                     │        │ pgvector)           │
                   └────────────────────┘        └─────────────────────┘
```

### 5.1 Stack by layer

| Layer | Choice | Why |
|---|---|---|
| **Database** | Supabase Postgres (+ `pgvector`) | You already use it; pgvector lets you **retire standalone ChromaDB** and keep similarity in one place. Auth + storage included. |
| **Ingestion** | Python CLI + worker (generalize `ingest.py`) | Wyscout/Opta CSV → validate → normalize → upsert all grains. |
| **Analytics engine** | `scout-engine` Python package | Consolidates persib `pipeline`+`models`+benchmark, predict-tier fit+trend, PostMatch team metrics. **Pure functions over DataFrames — no Streamlit/Next coupling.** The crown jewel. |
| **Compute API** | FastAPI (Python) | ML is Python; clean separation from the web tier. Serves smart-scouting runs, analysis, fit prediction, similarity, AI reports. Cache heavy results. |
| **Web product** | Next.js 16 / React 19 / Tailwind v4 / TS, TanStack Table, Recharts | You already have it in `scouting-tools/web`; this becomes the product. |
| **Internal lab** | Slim Streamlit importing `scout-engine` | Preserves your fast iteration; new metrics graduate from lab → engine → product. |
| **AI / reports** | Groq (primary) + Gemini (fallback); server-side docx/pdf generator | Reuse your prompt templates; fill your existing Word/PDF report templates so output matches what you already ship. |
| **Hosting** | Vercel (web) + Fly.io/Render/Railway (FastAPI) + Supabase | Standard, low-ops split. |

### 5.2 Why hybrid (not "all Streamlit" or "all web")

- **All Streamlit** is fastest to build but doesn't give you a shareable, multi-user, client-facing product — and you've already outgrown it (hence `scouting-tools/web`).
- **All web** would force you to rewrite mature ML/analytics in TypeScript — throwing away your strongest IP and slowing experimentation.
- **Hybrid** keeps Python where Python wins (data/ML), TypeScript where TS wins (UI/product), and kills the drift problem by making **one engine** the source both call. The Streamlit lab stays as your R&D bench, not a parallel product.

---

## 6. Data model (grains)

Four grains, one schema, in Supabase:

- **`players`** — current snapshot (you have this schema already).
- **`player_seasons`** — history grain (powers season trend + predict-tier; one row per player-league-season). *Your `Lorenzo Pellegrini`-style per-player history folders map here.*
- **`teams` + `team_matches`** — PostMatch grain (xG/xT/PPDA/field-tilt per team per match).
- **`leagues` + `league_strength_coefficients`** — powers cross-league fit; editable, versioned.
- **Workflow tables** — `shortlists`, `shortlist_players`, `notes`, `reports`, `users`.
- **Vector** — `pgvector` column on players/seasons for similarity (replaces ChromaDB).
- **Storage bucket** — raw Wyscout/Opta uploads + generated report files.

**Design now for tracking-data:** add nullable physical/off-ball columns (high-speed running, sprint distance, off-ball runs, pressing intensity) so a future SkillCorner feed slots in without a migration.

---

## 7. Suggested monorepo layout

```
football-scout-v5/
├─ packages/
│  ├─ scout-engine/     # Python: pipeline, models, benchmark, fit, team-metrics, ai, similarity
│  └─ scout-schemas/    # SQL migrations + shared types (pydantic ↔ generated TS)
├─ apps/
│  ├─ api/              # FastAPI serving scout-engine
│  ├─ web/              # Next.js product (from scouting-tools/web)
│  ├─ lab/              # Streamlit experimentation (from persib + predict-tier)
│  └─ ingest/           # CSV ingestion CLI/worker
├─ data/                # raw dumps (gitignored)
├─ infra/               # supabase migrations, docker-compose, deploy configs
└─ docs/                # this plan, engine_flow.md, prd.md, design docs
```

---

## 8. Phased roadmap (migration path)

**Phase 0 — Foundation.** Stand up the monorepo. Consolidate the Supabase schema (all four grains + workflow tables). Extract `scout-engine` from persib (`pipeline`+`models`+benchmark) + predict-tier (fit+trend) + PostMatch (team metrics) as pure, tested functions. Wire ingestion to upsert every grain. *Exit: one engine, one DB, data flowing in.*

**Phase 1 — Web parity.** Port the core analysis surfaces onto the engine via FastAPI: finder, player analysis, smart-scouting (tier + SHAP + outliers), similarity (pgvector), scatter, comparison. Collapse the persib ↔ scouting-tools duplication by pointing the web app at the engine. *Exit: the flagship lives in the web product, backed by the shared engine.*

**Phase 2 — Recruitment depth.** Promote cross-league **Fit Score + Tier + trend + confidence** to a first-class "Recruitment Fit" module. Add shortlists/boards/notes. Wire AI reports + **branded Word/PDF export** matching your current templates. *Exit: end-to-end recruit → shortlist → report.*

**Phase 3 — Team & match context.** Fold in PostMatch: team profiles, opponent analysis, match reports; link a player's form to team context. *Exit: player and team grains in one app.*

**Phase 4 — Smarter metrics.** Add the reference-tool layer: Player Impact rating (Twelve-style), role fingerprints + team-style fit (Gradient-style), and activate the physical/off-ball slots (SkillCorner-ready). *Exit: differentiated, role-first analytics.*

**Phase 5 — Scale & polish.** Auth & roles, caching, model registry/versioning, scheduled data refresh, monitoring. *Exit: production-grade, multi-user.*

---

## 9. Key decisions & risks

- **One engine is non-negotiable.** It's the whole reason you have three near-duplicate apps. Everything imports `scout-engine`; nothing re-implements it.
- **Consolidate the vector store** (ChromaDB → pgvector) to cut moving parts.
- **Recruitment fit is decision-support, not truth.** Coefficients are first-pass (4/6 on validation); always show confidence, keep them editable, and never present a Tier without its sample/minutes context.
- **Never mix metric provenance silently.** Wyscout xG ≠ Opta xG ≠ a custom model (your own PostMatch disclaimer). Tag every metric with its source; compare like-for-like.
- **Data licensing.** Wyscout/Opta/SkillCorner terms restrict storage/redistribution — keep raw data private, gate exports, and don't expose another provider's raw feed in a shareable product.
- **Don't boil the ocean.** Phases 0–2 deliver a usable, better-than-today product; Phases 3–5 are additive.

---

## 10. One-line summary

Pull the analytics out of three apps into a single Python `scout-engine`, serve it through your existing Next.js + Supabase product (with a Streamlit lab for R&D), and grow it from player benchmarking → recruitment fit → team context → role-first "smart" metrics.
