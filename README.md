# Prectar Growth Intelligence

Internal tool for the Prectar agency: enter a client domain → crawl the site → profile the
business → discover and benchmark competitors → score eight growth dimensions → generate
three documents:

1. **Client Growth Opportunity Report** — diagnosis and business impact, *no implementation detail*
2. **Internal Execution Playbook** — exact page fixes, keywords, tasks, checklist (team only)
3. **Proposal Roadmap** — scope, timeline, deliverables, outcomes with assumptions, package

Docs: [`docs/PRD.md`](docs/PRD.md) · [`docs/MILESTONES.md`](docs/MILESTONES.md) ·
schema: [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)

## Quick start (zero configuration)

```bash
npm install
npm run dev
```

Open http://localhost:3000 → **New analysis** → enter any URL.

With no env vars set, the tool runs fully self-contained:
- **Storage**: in-memory (swap to Supabase by setting env vars)
- **AI**: deterministic mock provider (swap to Claude with `ANTHROPIC_API_KEY`)
- **SERP**: deterministic mock competitors (swap with DataForSEO/SerpAPI credentials)
- **Crawling**: real — it will actually crawl the URL you enter. Set `MOCK_MODE=1` to
  synthesize the client site too (fully offline demo).

Note: the pipeline runs in-process, so deploy on a long-running Node host
(`next start`, a VM, Railway, Fly, etc.), not a serverless platform with short function
timeouts. A queue/worker split is milestone M6.

## Enabling real integrations

Copy `.env.example` to `.env.local` and fill in what you have — no code changes needed:

| Capability | Env vars |
|---|---|
| Claude AI reasoning | `ANTHROPIC_API_KEY` (optional `ANTHROPIC_MODEL`) |
| Competitor discovery via DataForSEO | `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORD` |
| Competitor discovery via SerpAPI | `SERPAPI_KEY` |
| Supabase persistence + team login | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |

For Supabase: create a project, run `supabase/migrations/0001_init.sql` in the SQL editor,
create team users under Auth → Users. When Supabase env vars are present, every page and
API route requires login (see `middleware.ts`).

## Architecture

```
app/
  page.tsx                     analyses dashboard
  analyses/new/                URL intake form
  analyses/[id]/               live pipeline progress + findings
  analyses/[id]/report|playbook|proposal   generated documents (print → PDF)
  admin/services/              service catalog & packages
  api/analyses/                create/list/detail endpoints
lib/
  types.ts                     domain model
  catalog.ts                   seeded Prectar services & packages
  store/                       Store interface + memory + Supabase impls
  providers/ai/                AiProvider: claude.ts, mock.ts (auto-fallback)
  providers/serp/              SerpProvider: dataforseo, serpapi, mock
  crawler/                     validate, robots-aware BFS crawl, extraction, synthetic sites
  engines/                     scoring (8 dimension scorers), competitors, opportunity gaps
  pipeline/run.ts              stage orchestrator (validate → … → outputs)
supabase/migrations/           Postgres schema + RLS + seed
docs/                          PRD, milestones
```

**Extension points** (Semrush, Ahrefs, Similarweb, social APIs, GBP, reviews, AI-search):
add a provider file under `lib/providers/`, register it in the factory, and/or upgrade the
relevant dimension scorer in `lib/engines/scoring.ts`. Nothing else changes.

**Information boundary**: opportunities store `clientSummary` (client-safe) and
`internalSteps` (playbook only). The pipeline strips `internalSteps` before anything is
passed to the client-report and proposal generators (`lib/pipeline/run.ts`, outputs stage).

## PDF export

Each document page has an **Export PDF** button that uses the browser's print dialog with a
dedicated print stylesheet (headers/nav stripped). Server-side PDF rendering is milestone M6.
