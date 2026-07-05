# Development Milestones

## M0 — Foundation ✅ (this MVP)
Next.js 14 + TypeScript + Tailwind scaffold, Supabase schema + in-memory store fallback,
provider factories (AI, SERP) with mock implementations, auth (Supabase email, bypassed
without env), dashboard shell.

## M1 — Crawl & extract ✅ (this MVP)
URL validation, robots-aware BFS crawler (fetch + cheerio, 100-page cap), full per-page
extraction (titles, meta, headings, text, links, images/alt, CTAs, forms, schema, social
links, contact details, page typing).

## M2 — Business profile & scoring ✅ (this MVP)
AI business identification (industry, services, audience, B2B/B2C, location, USP,
positioning); eight heuristic dimension scorers with findings.

## M3 — Competitor intelligence ✅ (this MVP)
SERP-driven discovery (mock/DataForSEO/SerpAPI adapters), candidate validation/ranking,
top-10 list, top-5 lightweight deep analysis with synthetic fallback.

## M4 — Opportunities & outputs ✅ (this MVP)
Opportunity engine (impact/effort/confidence/priority, service mapping, client/internal
split), client report, internal playbook, proposal roadmap; print-to-PDF export; admin
service catalog page.

## M5 — Real API wiring (next)
Set `ANTHROPIC_API_KEY` (already implemented), implement DataForSEO/SerpAPI request code
in the existing stubs, add retry/rate-limit handling, per-analysis cost tracking.

## M6 — Robustness
Move pipeline to a queue (e.g. Supabase queues / BullMQ + worker), resumable stages,
Playwright fetcher for JS-heavy sites, server-side PDF rendering, analysis re-runs and
comparison over time.

## M7 — Data-source expansion
Semrush/Ahrefs (keywords, backlinks), Similarweb (traffic), LinkedIn/Instagram/YouTube
(real social metrics), Google Business Profile + reviews (trust), AI-search visibility
probes. Each lands as a provider + one dimension-scorer upgrade.

## M8 — Team features
Roles (admin/analyst), editable opportunities before generation, report template
customization, proposal pricing configuration, client workspaces.
