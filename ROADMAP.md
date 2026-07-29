# Football Scout v5 — Development Roadmap (Claude Code)

A build-ready roadmap to assemble the unified super app. Pairs with `PLAN.md` (the architecture). Each phase has a **goal**, **prerequisites**, **tasks** (with target paths + a paste-ready Claude Code prompt), **acceptance criteria**, and a **definition of done**.

**How to use this with Claude Code**
- Work one phase at a time; don't start a phase until the previous one's "Definition of done" is green.
- Run Claude Code from the monorepo root (`football-scout-v5/`). Open this file, `PLAN.md`, and **`DESIGN.md`** so the agent has context.
- Each task's **Prompt** block is meant to be pasted into Claude Code as the task brief. Edit paths/names to taste.
- Source repos to migrate from (read-only references): `persib-scouting-wyscout`, `scouting-tools`, `scouting-predict-tier`, `PostMatchApp.py`.
- Commit per task. Keep the engine pure (no Streamlit/Next imports inside `scout-engine`).
- **Every web/UI task must follow `DESIGN.md`** (the Nike-style design system) — see "Design system" below. Reference its tokens by name; never hardcode ad-hoc colors or radii.

## Design system (binding for all UI work) — `DESIGN.md`
`DESIGN.md` ships alongside this roadmap and is the single source of truth for the look & feel. The web app (`apps/web`) and any exported cards/reports must conform to it. Carry it into the monorepo at `apps/web/DESIGN.md` during Phase 0.

**Non-negotiables (summary — defer to `DESIGN.md` for detail):**
- **Palette:** true black `{colors.ink}` `#111111`, white `{colors.canvas}` `#ffffff`, one soft gray `{colors.soft-cloud}` `#f5f5f5` carry ~95% of chrome. Color is reserved for data viz and semantic signals (`{colors.sale}` red, `{colors.success}` green, `{colors.info}` blue) — never decorative.
- **Type:** Inter (substitute for Helvetica Now) at 12–16px UI / 24–32px headings; reserve the 96px display tier for hero moments only. 8px-base spacing scale, `{spacing.section}` 48px between blocks.
- **Geometry:** pill CTAs (`{rounded.lg}` 30px / `{rounded.full}`), flat cards with **zero shadow** (only 1px `{colors.hairline}` dividers), square media tiles on `{colors.soft-cloud}`.
- **Components to reuse:** `button-primary` (black pill), `button-secondary` (soft-cloud pill), `filter-chip` / `filter-chip-active` (inverts to black), `search-pill`, `product-card` pattern (adapt to player card), `primary-nav` with 2px ink underline on active.
- **Scouting adaptation:** treat the player card like Nike's `product-card` (media/headshot on `{colors.soft-cloud}`, name in `{typography.body-strong}`, meta in `{colors.mute}`); use semantic accents for tier badges (S/A/B/C) and percentile bars, keeping the surrounding chrome monochrome.
- **`persib-scouting-wyscout/app.py`** already injects matching "Nike CSS" (Inter, `#111111`, `#f5f5f5`, pill buttons) — mine it for the concrete CSS values when building Tailwind tokens.

**Legend:** 🟦 backend/engine · 🟩 web · 🟨 data/infra · 🟪 AI · ⬜ not started

---

## Phase 0 — Foundation: monorepo, schema, the one engine
**Goal:** one repo, one database schema (all four data grains), and `scout-engine` extracted as the single source of truth with data flowing in.
**Prerequisites:** Supabase project, Python 3.11+, Node 20+, the three source repos available locally.

### 0.1 🟨 Scaffold the monorepo
- Target: `football-scout-v5/` with `packages/`, `apps/`, `data/`, `infra/`, `docs/`.
- Tooling: `uv` or `poetry` for Python workspace; `pnpm` workspace for JS; root `README.md`, `.gitignore`, `.env.example`.

> **Prompt:** "Create a monorepo at the repo root with this layout: `packages/scout-engine` (Python pkg), `packages/scout-schemas`, `apps/api` (FastAPI), `apps/web`, `apps/lab` (Streamlit), `apps/ingest`, plus `data/`, `infra/`, `docs/`. Set up a `pnpm-workspace.yaml` and a Python workspace (uv). Add root README, `.gitignore` (ignore `data/`, `.env`, `node_modules`, `__pycache__`, `.next`), and `.env.example`. Copy `DESIGN.md` into `apps/web/DESIGN.md` and translate its tokens (colors, spacing, radius, typography from the front-matter) into the Tailwind v4 theme config so the whole app inherits the design system from day one. Don't add app logic yet — just runnable skeletons that import cleanly."

### 0.2 🟨 Consolidate the Supabase schema (4 grains + workflow)
- Target: `packages/scout-schemas/migrations/*.sql`.
- Tables: `players` (port from `scouting-tools/app/schema.sql`), `player_seasons`, `teams`, `team_matches`, `leagues`, `league_strength_coefficients`, `shortlists`, `shortlist_players`, `notes`, `reports`, `users`. Enable `pgvector`; add nullable physical/off-ball columns (high-speed runs, sprint distance, off-ball runs, pressing intensity) for future tracking data.

> **Prompt:** "Read `scouting-tools/app/schema.sql`. Produce consolidated Supabase migrations under `packages/scout-schemas/migrations/` for these grains: current `players` (reuse existing columns), `player_seasons` (player-league-season history), `teams`, `team_matches` (xG/xGA/xT/PPDA/field_tilt/set-piece splits — see `PostMatchApp.py` columns), `leagues`, `league_strength_coefficients` (editable, versioned). Add workflow tables: `shortlists`, `shortlist_players`, `notes`, `reports`, `users`. Enable the `pgvector` extension and add an `embedding vector` column to `players` and `player_seasons`. Add nullable physical columns for future SkillCorner data. Include forward + rollback SQL and a short schema README."

### 0.3 🟦 Extract `scout-engine` (the crown jewel)
- Target: `packages/scout-engine/scout_engine/` with submodules: `pipeline/` (bronze/silver/gold), `models/` (train/predict/SHAP), `benchmark/` (percentiles, z-scores, composite & role attributes), `fit/` (league-strength + trend + confidence), `team/` (PostMatch metrics), `ai/` (Groq+Gemini), `similarity/`.
- **Rule:** pure functions over pandas DataFrames; no Streamlit/Next imports; everything unit-tested.

> **Prompt:** "Create the `scout_engine` Python package. Migrate logic (not UI) from: `persib-scouting-wyscout/pipeline` (bronze→silver→gold), `persib-scouting-wyscout/models` (XGBoost tier classifier + SHAP), `persib-scouting-wyscout/utils` + `config` (column mapping, position groups, composite/role attributes, percentile/z-score), `scouting-predict-tier/src` (engine, scorer, benchmark, trend → into `fit/`), and `PostMatchApp.py` team metrics (→ `team/`). Strip all Streamlit/UI code. Expose a clean public API (e.g. `run_smart_scouting()`, `analyze_player()`, `predict_fit()`, `find_similar()`, `team_profile()`, `generate_report()`). Add `pytest` unit tests, including porting `scouting-predict-tier/validate.py` as a regression test (must keep ≥4/6 labeled samples). No DB calls inside the engine — it takes/returns DataFrames."

### 0.4 🟨 Ingestion service
- Target: `apps/ingest/` — generalize `scouting-tools/app/ingest.py`.
- CSV (Wyscout player + history) and team/Opta CSV → validate → normalize via engine's column mapping → upsert to the correct grain. CLI + idempotent upserts.

> **Prompt:** "Build `apps/ingest` from `scouting-tools/app/ingest.py`. Support three input types: Wyscout current-season player CSV → `players`; Wyscout per-player history CSV (folder-per-player, e.g. the `Lorenzo Pellegrini` layout) → `player_seasons`; team/match CSV (Serie A team stats format) → `team_matches`. Normalize columns with `scout_engine`'s column mapping. Idempotent upserts keyed on (wyscout_id) or (team, match, date). Provide a CLI: `ingest players <path>`, `ingest history <dir>`, `ingest teams <path>`. Add a dry-run mode and a validation report."

**Acceptance criteria (Phase 0)**
- `scout-engine` imports with zero UI deps; `pytest` green; fit regression ≥4/6.
- Migrations apply cleanly to a fresh Supabase project; `pgvector` enabled.
- Ingesting a real Wyscout export populates `players`/`player_seasons`; a Serie A team CSV populates `team_matches`.
- **Definition of done:** one engine, one DB, data flowing in — no UI yet.

---

## Phase 1 — Web parity on the shared engine
**Goal:** the flagship's core analysis lives in the Next.js product, served by `scout-engine` via FastAPI. Collapse the persib ↔ scouting-tools duplication.
**Prerequisites:** Phase 0 done.

### 1.1 🟦 FastAPI compute service
- Target: `apps/api/` exposing engine endpoints: `/smart-scouting`, `/players/{id}/analyse`, `/similar`, `/scatter`, `/compare`. Cache heavy results (Redis or Supabase table). Pydantic schemas shared via `scout-schemas`.

> **Prompt:** "Create `apps/api` (FastAPI) that imports `scout_engine` and exposes: POST `/smart-scouting` (filters → ranked tier table + SHAP), GET `/players/{id}/analyse` (z-scores, role fit, percentile bars, peers, areas-to-improve), POST `/similar`, POST `/scatter`, POST `/compare`. Reads pull from Supabase; compute uses the engine. Add response caching for the smart-scouting run (keyed on filter hash). Generate Pydantic models in `packages/scout-schemas` and a typed OpenAPI spec."

### 1.2 🟩 Point the web app at the engine
- Target: `apps/web/` (migrate `scouting-tools/web`). Routes: players table, player profile (radar, profile bars, full stats, export card), analyse (z-score/role/cluster/peers/scatter/areas-to-improve), scatter-analysis, smart-scouting (talent table, outlier scatter, distribution charts).
- Replace any duplicated TS analytics with calls to the FastAPI engine.

> **Prompt:** "Migrate `scouting-tools/web` into `apps/web`. Keep the existing routes and components (TanStack Table, Recharts, export cards). Replace any analytics computed in TypeScript with calls to the FastAPI endpoints from 1.1, so the engine is the only place logic lives. Wire Supabase auth. **Conform every screen to `DESIGN.md`:** monochrome chrome on `{colors.ink}`/`{colors.canvas}`/`{colors.soft-cloud}`, pill CTAs (`button-primary`/`button-secondary`), `filter-chip` filters, flat zero-shadow cards with 1px `{colors.hairline}` dividers, 8px spacing scale, Inter type tiers. Style Recharts to the palette (axes/labels in `{colors.mute}`, series in the semantic accents only). Verify the players table, player profile, analyse page, scatter-analysis, and smart-scouting all render against real data and pass a `DESIGN.md` visual check."

### 1.3 🟦 Similarity via pgvector (retire ChromaDB)
- Target: `scout-engine/similarity/` writes embeddings to the `embedding` column; API `/similar` runs a pgvector nearest-neighbor query.

> **Prompt:** "Move similarity off ChromaDB onto pgvector. In `scout_engine`, compute player embeddings (reuse persib's similarity feature set) and write them to the `players.embedding` column during/after ingestion. Implement `/similar` as a pgvector cosine-distance query. Remove the ChromaDB dependency."

**Acceptance criteria (Phase 1)**
- Web product reproduces the flagship's finder, player analysis, smart-scouting, similarity, scatter, comparison — all backed by the engine.
- No analytics logic duplicated in TypeScript.
- **Definition of done:** the flagship lives in the web product on the shared engine; ChromaDB gone.

---

## Phase 2 — Recruitment depth (the differentiator)
**Goal:** cross-league Fit Score + Tier + trend + confidence as a first-class module; shortlists/boards; AI reports with branded Word/PDF export.
**Prerequisites:** Phase 1 done.

### 2.1 🟦🟩 Recruitment Fit module
- Engine `fit/` (already migrated) → API `/fit/predict` (target league, origin season(s) → Fit Score 0–100, Tier S/A/B/C, trend modifier, confidence). Web route `/recruitment-fit` with gauge, tier badge, season trend, confidence, editable league coefficients.

> **Prompt:** "Expose the `fit/` engine via API `/fit/predict` and build a web `/recruitment-fit` page: choose a player + target league → Fit Score gauge, Tier badge (S/A/B/C), season-trend chart, confidence label, and the per-metric breakdown. Surface league coefficients in a settings panel (editable, session + persisted to `league_strength_coefficients`). Always show sample size / minutes context with the tier — never a bare verdict. **Follow `DESIGN.md`:** gauge + trend chart in the monochrome-plus-semantic palette; Tier badges use the semantic accents (e.g. S→`{colors.success}`) on otherwise flat cards; coefficient editor uses `search-pill`/`button-primary` patterns."

### 2.2 🟩 Shortlists & workflow
- Target: `apps/web` + `shortlists`/`notes` tables. Save players to lists, add notes/tags, pipeline stages, watchlists.

> **Prompt:** "Add a shortlist/board feature: create named shortlists, add/remove players, per-player notes and tags, and a simple pipeline stage (e.g. Watch → Shortlisted → Contacted → Rejected). Persist to the `shortlists`/`shortlist_players`/`notes` tables. Add a 'Save to shortlist' action across players table, profile, and smart-scouting."

### 2.3 🟪 AI reports + branded export
- Engine `ai/` (Groq primary, Gemini fallback) → API `/reports/generate`. Server-side docx/pdf generator that fills your existing report templates (match the uploaded Persib/Menalo report style).

> **Prompt:** "Wire AI scouting reports: `scout_engine/ai` (Groq primary, Gemini fallback, role-aware, league-relative) behind API `/reports/generate`. Then build a server-side exporter that renders the report into branded Word and PDF matching the existing templates (see the Persib AMF and Luka Menalo reports). **Apply `DESIGN.md` to the export layout and on-screen export cards** (monochrome chrome, `{colors.soft-cloud}` media stage, semantic accents for tier/percentile only, pill buttons, flat cards) so generated assets are visually consistent with the web product. Store generated files in Supabase storage and the `reports` table; add a 'Generate report' + 'Download Word/PDF' action on the player page."

**Acceptance criteria (Phase 2)**
- A user can: discover → analyse → check recruitment fit → save to shortlist → generate a branded report. End to end.
- **Definition of done:** the full recruit-to-report workflow works.

---

## Phase 3 — Team & match context
**Goal:** fold in PostMatch team metrics; link player form to team context.
**Prerequisites:** Phase 2 done.

### 3.1 🟦🟩 Team profiles & match reports
- Engine `team/` → API `/teams/{id}/profile`, `/matches/{id}/report`. Web routes for team advanced profile (xG/xT/PPDA/field tilt), league table, rankings, xG-by-match, opponent analysis.

> **Prompt:** "Expose `scout_engine/team` via API and build web team pages: team advanced profile (xG/xGA/xT/PPDA/field tilt/game control), league table + rankings (port from `PostMatchApp.py`), xG-by-match chart, and a match report view. Add an opponent-analysis view comparing two teams. **Conform to `DESIGN.md`** — reuse the table, card, and chart styling established in Phase 1 (monochrome chrome, semantic accents for data only)."

### 3.2 🟦 Link player ↔ team context
> **Prompt:** "On the player profile, add a 'team context' panel: the player's team style metrics and how the player's output relates to team volume (e.g. share of team xG/touches). Pull from `team_matches` for the player's club."

**Acceptance criteria (Phase 3):** player and team grains coexist; a scout can read a player's numbers against their team's style. **Definition of done:** team context shipped.

---

## Phase 4 — Smarter metrics (reference-tool layer)
**Goal:** role-first, multi-source analytics.
**Prerequisites:** Phase 3 done.

- **4.1 🟦 Player Impact rating (Twelve-style):** an action-weighted impact number above the percentile bars. *Prompt: "Add a possession-value-style Player Impact rating to the engine and surface it as the headline number on the player profile; document the method in `docs/`."*
- **4.2 🟦🟩 Role fingerprints + team-style fit (Gradient-style):** per-position role templates; score a player's fit to a role and to your team's style. *Prompt: "Add role fingerprints per position group and a team-style fit score; show 'fits our system' alongside 'is good'."*
- **4.3 🟨 Activate physical/off-ball slots (SkillCorner-ready):** ingestion + UI for the nullable physical columns when a feed arrives. *Prompt: "Wire ingestion and profile UI for the physical/off-ball columns so a SkillCorner-style feed slots in without migration."*

**Definition of done:** role-based, differentiated metrics live.

---

## Phase 5 — Scale & polish
**Goal:** production-grade, multi-user.
- 🟩 Auth & roles (Supabase RLS), 🟦 caching, 🟦 model registry/versioning (track which feature set/model produced a verdict), 🟨 scheduled data refresh, 🟨 monitoring/logging, 🟩 deploy (Vercel web + Fly.io/Render API + Supabase).

> **Prompt:** "Harden for production: Supabase RLS + roles, response/result caching, a model registry that versions trained models and records which model+features produced each verdict, a scheduled ingestion refresh job, and basic monitoring. Add deploy configs: Vercel for `apps/web`, Fly.io (or Render) for `apps/api`, Supabase migrations in CI."

**Definition of done:** multi-user, observable, deployable.

---

## Cross-cutting guardrails (apply every phase)
- **One engine.** No analytics logic in TypeScript or Streamlit — only in `scout-engine`.
- **One design system.** Every UI surface, export card, and report conforms to `DESIGN.md` and references its tokens by name. No ad-hoc colors, shadows, or button shapes; color is reserved for data viz + semantic signals.
- **Tag metric provenance.** Wyscout xG ≠ Opta xG ≠ custom model. Never mix sources silently.
- **Fit is decision-support.** Always show confidence + sample size with any Tier.
- **Keep raw data private.** Respect Wyscout/Opta/SkillCorner terms; gate exports.
- **Test as you go.** Engine changes ship with unit tests; the fit regression (`validate.py`) must stay green.
- **Lab stays a lab.** `apps/lab` (Streamlit) imports the engine for R&D; new metrics graduate lab → engine → product. It is never a parallel product.

## Suggested first session with Claude Code
1. Open `PLAN.md` + `ROADMAP.md` in the repo.
2. Run task **0.1** (scaffold), commit.
3. Run **0.2** (schema), apply migrations to a throwaway Supabase project, commit.
4. Run **0.3** (extract engine) — this is the big one; review the public API and tests carefully before moving on.
5. Run **0.4** (ingestion), load one real Wyscout export end to end.
