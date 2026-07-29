# Architecture hub landing page

Type: task
Status: resolved
Labels: wayfinder:task
Blocked by: 04

## Question

Build `/` as the PSGC Platform architecture hub, porting `df-architecture.html`'s diagram (Inputs → PSGC Data Processor → Outputs) to a responsive React layout per `DESIGN.md`. Module nodes (Data Collector, Tactical Board, Reports Dashboard, Data Modelling) route into their modules; non-module nodes (Catapult API, video input, processor) open an info panel — role + which phase delivers them. Nothing dead. Decide the back-to-hub / cross-module nav chrome here (fog item on the map — record the choice when resolving).

## Answer

Built as `web/app/page.tsx`. Three lanes (Input → Processor → Output); module nodes are ink cards routing to `/platform?view=board`, `/dashboard`, `/cv`; input/processor nodes open an inline info panel (role + delivery phase) — nothing dead. **Nav fog resolved:** one slim sticky top bar (`components/ui/TopNav.tsx`) — wordmark → hub, module links with 2px ink underline on active.
