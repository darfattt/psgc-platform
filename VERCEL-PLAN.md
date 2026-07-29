# DF Football Platform — Vercel Prototype Plan (JS Rebuild)

**29 July 2026 · pairs with `DF-RESEARCH.md`**
The HTML files (`df-platform.html`, `df-dashboard.html`, `df-cv-modelling.html`, `df-architecture.html`) are **context and interaction spec only**. This plan gets a shareable prototype onto Vercel fast, then rebuilds it properly in JS (Next.js + React) for a better experience — same stack as `scouting-tools/web`, so it later merges into the Football Scout v5 monorepo as `apps/matchday`.

---

## Phase 0 — Ship the HTML prototypes to Vercel today (~30 min)

Get a URL you can open on the actual tablet and share with coaches before writing any JS. Vercel serves static files with zero build.

```
df-prototype/
├─ index.html          ← landing page linking the four prototypes
├─ platform.html       ← copy of df-platform.html
├─ dashboard.html      ← copy of df-dashboard.html
├─ cv.html             ← copy of df-cv-modelling.html
├─ architecture.html   ← copy of df-architecture.html
└─ vercel.json         ← optional: {"cleanUrls": true}
```

Steps: `npm i -g vercel` → `vercel login` → `vercel` in the folder (accept defaults, framework = Other) → `vercel --prod`. Or push the folder to a GitHub repo and click **Import** on vercel.com — every push then auto-deploys, and each branch gets a preview URL. Protect it: Vercel → Settings → Deployment Protection (password/Vercel Auth), since squad names shouldn't be public.

**Exit:** a phone/tablet-accessible URL of the current prototypes for feedback rounds. This deployment is disposable.

## Phase 1 — Scaffold the real JS prototype (Next.js on Vercel)

Stack (matches Scout v5 so nothing is throwaway): **Next.js 16 · React 19 · TypeScript · Tailwind v4** · Zustand (match state) · Vercel deploy. No database yet — the simulated match stays, ported as a proper engine module.

```
df-matchday/                       ← later moves to football-scout-v5/apps/matchday
├─ app/
│  ├─ layout.tsx                   ← chrome: utility bar, nav, phase stepper (from DESIGN.md tokens)
│  ├─ page.tsx                     ← pre-match setup
│  ├─ collector/page.tsx           ← Data Collector
│  ├─ board/page.tsx               ← AI Tactical Board (smartboard)
│  ├─ dashboard/page.tsx           ← reports
│  └─ post/page.tsx                ← D+1 sequence status
├─ components/
│  ├─ pitch/Pitch.tsx              ← shared SVG pitch (zones, dots, heat layers as props)
│  ├─ pitch/DrawLayer.tsx          ← pen/arrow/zone annotations (pointer events)
│  ├─ collector/{PlayerGrid,ActionPad,EventFeed,SpeechBar}.tsx
│  ├─ board/{Toolbar,SelPanel,InsightCard,VsBars}.tsx
│  └─ ui/{Tile,Badge,Chip,PillButton}.tsx   ← DESIGN.md primitives
├─ lib/
│  ├─ store.ts                     ← Zustand: match clock, events, draft, drawings, physical
│  ├─ sim.ts                       ← match simulator (port of the HTML generator)
│  ├─ insights.ts                  ← rule-based insights + AI board read
│  └─ types.ts                     ← Event, Player, Shape, Zone — shared with scout-schemas later
└─ tailwind.config / globals.css   ← DESIGN.md tokens (ink/canvas/soft-cloud, pills, spacing)
```

Porting rule: the HTML files are the spec — copy behavior, not code. Each HTML feature maps to a component; the simulator and insight rules port nearly 1:1 into `lib/`.

**Why JS is the better experience** (what the HTML can't do well):
- Component state instead of innerHTML re-renders → no flicker, 60fps drawing, smooth clock
- Proper pointer/gesture handling (multi-touch pinch on the board, palm rejection headroom)
- Route-based views with shared state; PWA install on the tablet (offline-first shell)
- Real Web Speech API for the mic (Chrome on tablet) instead of simulated typing
- Code splitting, TypeScript safety, tests on the sim/insights modules

**Exit:** near-live prototype at `df-matchday.vercel.app` with parity to `df-platform.html`, but smoother.

## Phase 2 — Prototype hardening (still no backend)

- **PWA + offline-first:** service worker; events queue in IndexedDB (stadium connectivity guardrail from the research brief).
- **Speech:** Web Speech API with the "player action zone" grammar + confirm chip; fallback to text.
- **Board UX:** two-finger pan/zoom on the pitch, pressure-width pen, shape smoothing; export board snapshot as PNG (html-to-image, same lib as scouting-tools).
- **AI read v2:** send annotation geometry + aggregates to a `/api/board-read` route (Vercel serverless) calling Groq (primary) / Gemini (fallback) with a structured prompt; rule-based fallback stays for offline.
- **Demo mode toggle:** the simulator becomes a switch, so the same build works for demos and real matches later.

## Phase 3 — Wire real data (exits prototype territory)

- Supabase project (shared with Scout v5): `matches`, `match_events`, `player_physical` + Realtime channel per match; collector writes events, board/dashboard subscribe.
- Catapult adapter as a Vercel cron/edge poller (mocked until API tokens are confirmed).
- Auth (Supabase) + roles: analyst (write), coach (board), management (dashboard read-only).
- Merge into `football-scout-v5` monorepo as `apps/matchday`; Vercel monorepo project with root `apps/matchday`.
- D+1 CV sequence runs elsewhere (GPU worker per `CV-MODELLING-PLAN.md`) and lands in the same tables; dashboard flips match status when it arrives.

## Vercel specifics & gotchas

- **Free (Hobby) tier is fine** through Phase 2; serverless functions cover `/api/board-read`. The CV pipeline never runs on Vercel — it's a batch GPU job elsewhere.
- Set env vars in Vercel dashboard: `GROQ_API_KEY`, `GEMINI_API_KEY` (Phase 2), `NEXT_PUBLIC_SUPABASE_URL/ANON_KEY` (Phase 3). Never in the repo.
- Preview deployments = every branch/PR gets its own URL — use them for coach feedback instead of screenshots.
- Keep Deployment Protection on until there's auth.
- Tablet check: test on the actual device early — Safari/Android pointer events and `touch-action:none` on the board are the usual snags.

## Suggested first session (with Claude Code)

1. Phase 0 deploy (30 min) — share the URL.
2. `create-next-app` scaffold + Tailwind tokens from DESIGN.md → commit.
3. Port `lib/sim.ts` + `lib/types.ts` from `df-platform.html`, with a couple of unit tests.
4. Build `Pitch.tsx` + collector page → parity with the HTML collector.
5. Board + DrawLayer + AI read (rule-based) → deploy `--prod`.

**Definition of done (prototype):** a coach can open the Vercel URL on a tablet, run a simulated match, tag events, draw on the board, get AI reads, and see the dashboard — with the smoothness the HTML version can't deliver.
