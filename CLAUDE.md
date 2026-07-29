# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A **planning and prototyping workspace**, not an application. It contains design/architecture documents plus throwaway single-file HTML prototypes for two related football-analytics products. There is no package manager, build system, test suite, or git repo here — the real code lives in (or will be scaffolded into) a separate `football-scout-v5/` monorepo described by `PLAN.md` and `ROADMAP.md`.

Consequence: there are no build/lint/test commands. Prototypes are opened directly in a browser (`start df-platform.html`). The only shipping path currently defined is `VERCEL-PLAN.md` Phase 0 — copy the HTML files into a `df-prototype/` folder and `vercel --prod` them as static files (framework = Other, no build step).

## The two products

**Football Scout v5** — the recruitment/scouting product. Post-hoc analysis of Wyscout per-90 data. Its thesis is consolidation: three existing Streamlit/Next apps (`persib-scouting-wyscout`, `scouting-tools`, `scouting-predict-tier`) plus `PostMatchApp.py` re-implement the same analytics and drift apart. v5 extracts them into one Python package.

```
scout-engine (Python pkg — single source of truth: pipeline · models · benchmark · fit · team · ai · similarity)
   ├── imported by apps/api (FastAPI, heavy compute + model serving)
   │       └── consumed by apps/web (Next.js 16 / React 19 / TS / Tailwind v4)
   └── imported by apps/lab (Streamlit, R&D only)
                    all backed by Supabase Postgres + pgvector
```

**DF Football Platform** — the matchday layer, first-party event capture. Becomes `apps/matchday` in the v5 monorepo and shares its Supabase. Inputs: Data Collector tablet (player → zone → action tagging, plus speech-to-text) + Catapult physical-stats API → DF Data Processor (near-live merge) → outputs: AI Tactical Board (smartboard the coaches draw on), Reports Dashboard, Data Modelling.

Two invariants people get wrong about DF:
- **Video is not in the live path.** Only the Collector tablet and Catapult are near-live. Wide-view video enters a batch CV sequence at **D+1 (~24h)**: detect → track → homography → auto-events → reconcile against the matchday dataset → derived models.
- **"Near-live data processor" is a component description, not the product name.** The product is DF Football Platform.

## Document map (read the right one)

| File | Role |
|---|---|
| `PLAN.md` | Scout v5 architecture, stack rationale, data grains, monorepo layout |
| `ROADMAP.md` | Scout v5 build plan, Phases 0–5, each task with a paste-ready prompt |
| `DESIGN.md` | **Binding** design system for all UI work (see below) |
| `DF-RESEARCH.md` | DF platform brief — architecture, workflow, build order. **Supersedes `NEAR-RESEARCH.md`** |
| `VERCEL-PLAN.md` | DF JS rebuild + deployment plan (Next.js target structure) |
| `DASHBOARD-PLAN.md` | DF reports dashboard: pages, audiences, data timeline |
| `CV-MODELLING-PLAN.md` | DF D+1 CV pipeline: medallion stages, grains, phased build |

`NEAR-RESEARCH.md` and `near-prototype.html` are the superseded earlier naming ("NEAR"). Don't build on them; the `df-*` files are current.

## The HTML prototypes are specs, not code

`df-platform.html`, `df-dashboard.html`, `df-cv-modelling.html`, `df-architecture.html` are self-contained single files (inline `<style>` + `<script>`, no dependencies, `innerHTML` re-render, simulated match clock and event generator).

**They are context and interaction spec only — do not extend them further.** The intended path is a JS rebuild per `VERCEL-PLAN.md` Phase 1: Next.js 16 / React 19 / TS / Tailwind v4 / Zustand. The porting rule is *copy behavior, not code*. `df-platform.html` maps roughly 1:1: its `SQUAD`/`FORMATIONS`/`FORM_COORDS`/action-set constants and `autoEvent`/`tick` simulator → `lib/sim.ts`; `aiReadBoard` rule logic → `lib/insights.ts`; the `data-view` panes (`setup`/`collector`/`board`/`dash`/`post`) → routes; the pitch SVG, zone grid (3 cols × 6 rows), and draw tools → `components/pitch/`.

If asked to change prototype behavior, prefer proposing the equivalent change in the JS target unless the user explicitly wants the HTML patched for a demo.

## Design system (binding)

`DESIGN.md` is a Nike-derived design analysis and is the single source of truth for every UI surface, export card, and report. Reference its tokens by name; never introduce ad-hoc colors, shadows, or button shapes.

- Palette: `ink #111111`, `canvas #ffffff`, `soft-cloud #f5f5f5` carry ~95% of chrome. Color is reserved for data viz and semantic signal — `sale #d30005`, `success #007d48`, `info #1151ff` — never decoration.
- Type: Inter (substitute for Helvetica Now), 12–16px UI / 24–32px headings; the 96px display tier is hero-only.
- Geometry: pill CTAs (`rounded.full`), flat cards with **zero shadow** — 1px `hairline #cacacb` dividers only, square media on soft-cloud.
- Spacing: 8px base, 48px (`spacing.section`) between major blocks.

The HTML prototypes already declare these as CSS custom properties (`--ink`, `--cloud`, `--hairline`, `--pill`, …) — match those names when translating into the Tailwind v4 theme.

## Guardrails that recur across every plan

- **One engine.** Analytics logic lives only in `scout-engine` — never re-implemented in TypeScript or Streamlit. This is the entire reason v5 exists.
- **Engine purity.** `scout-engine` is pure functions over pandas DataFrames: no Streamlit/Next imports, no DB calls, everything unit-tested. `apps/lab` (Streamlit) is R&D only, never a parallel product; new metrics graduate lab → engine → product.
- **Tag metric provenance, always.** Wyscout xG ≠ Opta xG ≠ DF's own model; collector ≠ catapult ≠ cv. Every row and every displayed metric carries its source; never mix silently. CV never overwrites Collector events — it writes `cv_events` plus an `event_reconciliation` audit row.
- **Fit scores are decision-support, not truth.** League-strength coefficients are first-pass estimates (4/6 on the labeled validation set); never show a Tier without its confidence, minutes, and sample context. The `validate.py` regression must stay ≥4/6.
- **Keep raw data private.** Wyscout/Opta/SkillCorner licensing restricts storage and redistribution — gate exports, never expose a provider's raw feed. Own-camera CV data is the exception (first-party) but still under club privacy policy.
- **Secrets in Vercel/env only** — `GROQ_API_KEY`, `GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL/ANON_KEY`. The prototype is deliberately public (no gate, no login) because it runs on invented simulator fixtures only — the moment real squad data enters, access control has to come back first.
- **Design for tracking data now.** Schemas carry nullable physical/off-ball columns (high-speed runs, sprint distance, pressing intensity) so a future SkillCorner-class feed needs no migration.

## AI stack convention

Groq primary, Gemini fallback, everywhere across both products (scouting reports, tactical-board reads). The DF board read keeps a rule-based fallback so it still works offline at the stadium.

## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<feature-slug>/` in this repo. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary — label string equals role name (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
