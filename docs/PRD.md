# Prectar Growth Intelligence — Product Requirements Document

**Version:** 1.0 (MVP) · **Owner:** Prectar · **Status:** In development

---

## 1. Overview

Prectar Growth Intelligence (PGI) is an internal tool for the Prectar agency team. Given a
client's domain, PGI crawls the site, builds a business profile, discovers and analyzes
competitors, scores the client against them across eight growth dimensions, and generates
three documents:

| Output | Audience | Contains | Explicitly excludes |
|---|---|---|---|
| **Growth Opportunity Report** | Client | Diagnosis, business impact, competitor snapshot, 90-day roadmap themes, recommended Prectar services | Implementation detail (how-to steps, exact keywords, page-level fixes) |
| **Internal Execution Playbook** | Prectar team | Exact page-level fixes, SEO tasks, keywords, suggested pages, content and social ideas, execution checklist | — |
| **Proposal Roadmap** | Client (sales) | Scope of work, timeline, deliverables, expected outcomes with stated assumptions, suggested package | Implementation detail |

The information-boundary rule is enforced structurally: opportunities carry a
`client_summary` (safe for the report/proposal) and `internal_steps` (playbook only). The
client report generator never receives internal steps.

## 2. Goals & non-goals

**Goals (MVP)**
- One URL in → three documents out, in under ~10 minutes for a typical site.
- Runs end-to-end with **zero external API keys** using realistic mock adapters; real keys
  are enabled via environment variables with no code changes.
- Every external integration (AI, SERP, social, backlinks, reviews) sits behind a provider
  interface so Semrush, Ahrefs, Similarweb, LinkedIn, Instagram, YouTube, GBP, review and
  AI-search APIs can be added later.
- Findings stored in a normalized, entity/dimension-oriented schema (a pragmatic
  "knowledge graph"): entities (client, competitors) × dimensions × findings.

**Non-goals (MVP)**
- No rank tracking, backlink data, traffic estimation, or paid-tool data (mocked only).
- No multi-tenant/client portal — internal team only.
- No queue infrastructure; the pipeline runs in-process (documented upgrade path).
- No white-label theming of PDFs beyond a print stylesheet.

## 3. Users

- **Analyst / strategist** — runs analyses, reviews outputs, edits nothing in MVP.
- **Account manager / founder** — exports the client report and proposal.
- All authenticated users see all analyses (roles deferred to a later phase).

## 4. Core flow (MVP)

1. User signs in (Supabase email auth; auth is bypassed when Supabase env vars are absent, for local dev).
2. User enters a client URL. System validates (DNS-shaped, reachable, normalizes to origin).
3. **Crawl** — BFS from the homepage, same host only, up to 100 pages (configurable),
   respecting `robots.txt` disallow rules and a per-request timeout.
4. **Extract** per page: title, meta description, H1/H2/H3, body text + word count,
   internal/external links, images + alt coverage, CTAs, forms, schema.org types,
   social profile links, emails/phones, page type (home/service/product/blog/contact/about/other).
5. **Business profile** (AI): industry, services/products, target audience, B2B/B2C,
   locations, USP, brand positioning.
6. **Competitor discovery** (SERP provider): queries built from industry + services +
   location → candidates → validated & ranked → top 10 kept, top 5 deep-analyzed
   (lightweight crawl, ~8 pages each; synthetic fallback if a competitor site is unreachable).
7. **Scoring** — client and each deep-analyzed competitor scored 0–100 on eight
   dimensions: website quality, SEO basics, content depth, social presence, brand
   positioning, trust signals, conversion strength, AI search readiness. Scores are
   deterministic heuristics over extracted data (auditable), with findings attached.
8. **Opportunities** (AI + heuristics): gaps vs. competitors → opportunities with
   impact (1–5), effort (1–5), confidence (0–1), priority = impact × confidence ÷ effort,
   each mapped to Prectar services, each with `client_summary` + `internal_steps`.
9. **Outputs** (AI): the three documents, stored as structured JSON and rendered as
   print-ready pages (browser print-to-PDF; server-side PDF is a later milestone).

Pipeline stages report status (`pending / running / completed / failed`) and the UI polls
for live progress. A failed stage marks the analysis failed with the error retained.

## 5. Architecture

```
Client URL
  → Validate + Crawl (Website Intelligence)
  → Extraction (per-page structured data)
  → Business Identification Engine        [AI provider]
  → Competitor Discovery + Validation     [SERP provider]
  → Competitor Deep Analysis (top 5)      [crawler]
  → Scoring Engine (8 dimensions × entities → findings)   ← "knowledge graph" store
  → Opportunity Engine (impact/effort/confidence/priority, service mapping) [AI]
  → Output Generators: Client Report · Internal Playbook · Proposal [AI]
```

The long engine list from the vision (SEO/Content/Social/Brand/AI-visibility/Market/
Conversion/Trust intelligence) maps onto the **scoring dimensions**; each dimension is an
independent scorer module, so upgrading one (e.g., swapping heuristic social scoring for
real LinkedIn/Instagram APIs) touches one file.

### Provider abstraction

| Interface | MVP implementations | Later |
|---|---|---|
| `AiProvider` | `claude` (when `ANTHROPIC_API_KEY` set), `mock` | OpenAI |
| `SerpProvider` | `dataforseo`/`serpapi` stubs, `mock` | full impls |
| Dimension scorers | heuristic | Semrush, Ahrefs, Similarweb, social APIs, GBP, reviews |

Selection is by env var with automatic fallback to mock — the pipeline never branches on
"mock vs real"; it only talks to interfaces.

### Storage

Supabase Postgres (see `supabase/migrations/0001_init.sql`). When `SUPABASE_URL` is not
set, an in-memory store implementing the same `Store` interface is used so the app runs
out of the box. RLS restricts all tables to authenticated users.

## 6. Functional requirements

- **FR1** URL validation: reject non-http(s), unresolvable, or unreachable URLs with a clear message.
- **FR2** Crawl cap default 100 pages (`CRAWL_MAX_PAGES`), 10s per-request timeout, robots.txt disallow respected, polite 300ms delay between requests.
- **FR3** All 14 extraction fields listed in the core flow captured per page.
- **FR4** Business profile with the 7 attributes; editable rerun is out of scope for MVP.
- **FR5** Top 10 competitors ranked; exactly the top 5 deep-analyzed; client's own domain and non-business domains (directories, socials, wikipedia) filtered out.
- **FR6** Eight dimension scores per entity with at least the findings that produced the score.
- **FR7** Every opportunity has impact, effort, confidence, priority, ≥1 mapped service, a client-safe summary, and internal steps.
- **FR8** Client report and proposal contain **no** internal steps, exact keyword lists, or page-level fix detail.
- **FR9** All three outputs exportable to PDF (print stylesheet + browser print in MVP).
- **FR10** Admin page shows the service catalog and package tiers (seeded; editable later).
- **FR11** Analyses list with status; detail page with live stage progress.

## 7. Service catalog (seed)

SEO, Content Marketing, Web Design & Development, Paid Advertising, Social Media
Management, Branding & Positioning, Conversion Rate Optimization, AI Search Optimization.
Packages: **Starter** (audit + quick wins), **Growth** (SEO + content + CRO retainer),
**Scale** (full-funnel: SEO, content, paid, social, AI-search).

## 8. Risks & mitigations

- **JS-rendered sites** extract poorly with fetch+parse → Playwright-based fetcher is an
  optional drop-in behind the same `fetchPage` signature (milestone M7).
- **Serverless timeouts** — the in-process pipeline suits a long-running Node host (or
  `next dev`/`next start` on a VM). Queue/worker split is the documented upgrade path.
- **AI hallucination in reports** — generators receive only stored findings as context and
  outputs are structured JSON validated before save; mock provider is fully deterministic.

## 9. Success criteria (MVP)

- Team can run an analysis on a real small-business site with no API keys and get three
  coherent, well-formatted documents.
- Setting `ANTHROPIC_API_KEY` upgrades profile/opportunity/report quality with no code change.
- Adding a new data source requires: one provider file + registration in one factory.
