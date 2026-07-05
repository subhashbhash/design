-- Prectar Growth Intelligence — initial schema
-- Entities (client site, competitors) × dimensions × findings form the
-- "knowledge graph" core; documents are generated from it.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- analyses
create table analyses (
  id            uuid primary key default gen_random_uuid(),
  domain        text not null,                    -- normalized origin, e.g. https://acme.com
  status        text not null default 'pending',  -- pending | running | completed | failed
  current_stage text,
  stages        jsonb not null default '[]',      -- [{key,label,status,startedAt,finishedAt,error}]
  error         text,
  created_by    uuid references auth.users (id),
  created_at    timestamptz not null default now(),
  finished_at   timestamptz
);

-- ------------------------------------------------------------------ pages
create table pages (
  id          uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references analyses (id) on delete cascade,
  entity      text not null default 'client',     -- 'client' | competitor domain
  url         text not null,
  page_type   text,                               -- home|service|product|blog|about|contact|other
  data        jsonb not null,                     -- full ExtractedPage (title, meta, headings, links, ctas, forms, schema, contacts…)
  created_at  timestamptz not null default now()
);
create index pages_analysis_idx on pages (analysis_id, entity);

-- ------------------------------------------------------- business profiles
create table business_profiles (
  analysis_id uuid primary key references analyses (id) on delete cascade,
  industry    text,
  model       text,                               -- B2B | B2C | B2B2C
  services    jsonb not null default '[]',
  products    jsonb not null default '[]',
  audience    text,
  locations   jsonb not null default '[]',
  usp         text,
  positioning text,
  summary     text,
  created_at  timestamptz not null default now()
);

-- ------------------------------------------------------------- competitors
create table competitors (
  id            uuid primary key default gen_random_uuid(),
  analysis_id   uuid not null references analyses (id) on delete cascade,
  domain        text not null,
  name          text,
  rank          int not null,                     -- 1..10
  relevance     numeric,                          -- 0..1 validation/ranking score
  deep_analyzed boolean not null default false,   -- true for top 5
  source        text,                             -- serp query that surfaced it
  synthetic     boolean not null default false,   -- true when analysis data is mocked/unreachable-fallback
  created_at    timestamptz not null default now()
);
create index competitors_analysis_idx on competitors (analysis_id);

-- -------------------------------------------- dimension scores (+findings)
-- entity = 'client' or a competitor domain. One row per entity × dimension.
create table dimension_scores (
  id          uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references analyses (id) on delete cascade,
  entity      text not null,
  dimension   text not null,  -- website_quality|seo|content|social|brand|trust|conversion|ai_readiness
  score       int not null,   -- 0..100
  findings    jsonb not null default '[]', -- [{label,severity:'good'|'warn'|'bad',detail}]
  created_at  timestamptz not null default now(),
  unique (analysis_id, entity, dimension)
);
create index dimension_scores_analysis_idx on dimension_scores (analysis_id);

-- ----------------------------------------------------------- opportunities
create table opportunities (
  id             uuid primary key default gen_random_uuid(),
  analysis_id    uuid not null references analyses (id) on delete cascade,
  title          text not null,
  dimension      text,
  category       text,                            -- quick_win | strategic | foundational
  impact         int not null,                    -- 1..5
  effort         int not null,                    -- 1..5
  confidence     numeric not null,                -- 0..1
  priority       numeric not null,                -- impact * confidence / effort
  service_ids    jsonb not null default '[]',     -- mapped Prectar services
  client_summary text not null,                   -- safe for client report/proposal
  internal_steps jsonb not null default '[]',     -- playbook only — never sent to client generators
  created_at     timestamptz not null default now()
);
create index opportunities_analysis_idx on opportunities (analysis_id);

-- ---------------------------------------------------------------- services
create table services (
  id          text primary key,                   -- slug, e.g. 'seo'
  name        text not null,
  description text,
  category    text,
  active      boolean not null default true
);

create table packages (
  id          text primary key,                   -- starter | growth | scale
  name        text not null,
  description text,
  service_ids jsonb not null default '[]',
  ideal_for   text
);

-- ----------------------------------------------------------------- outputs
create table outputs (
  id          uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references analyses (id) on delete cascade,
  type        text not null,                      -- client_report | playbook | proposal
  content     jsonb not null,                     -- structured document (rendered by the app)
  created_at  timestamptz not null default now(),
  unique (analysis_id, type)
);

-- --------------------------------------------------------------------- RLS
alter table analyses          enable row level security;
alter table pages             enable row level security;
alter table business_profiles enable row level security;
alter table competitors       enable row level security;
alter table dimension_scores  enable row level security;
alter table opportunities     enable row level security;
alter table services          enable row level security;
alter table packages          enable row level security;
alter table outputs           enable row level security;

-- Internal tool: every authenticated team member can read/write everything.
do $$
declare t text;
begin
  foreach t in array array['analyses','pages','business_profiles','competitors',
                           'dimension_scores','opportunities','services','packages','outputs']
  loop
    execute format(
      'create policy "team_all_%s" on %I for all to authenticated using (true) with check (true)', t, t);
  end loop;
end $$;

-- -------------------------------------------------------------------- seed
insert into services (id, name, description, category) values
  ('seo',       'SEO',                          'Technical, on-page and local search optimization', 'organic'),
  ('content',   'Content Marketing',            'Editorial strategy, blog and landing-page content', 'organic'),
  ('webdev',    'Web Design & Development',     'Site rebuilds, performance and UX engineering', 'build'),
  ('paid',      'Paid Advertising',             'Search and social paid acquisition', 'paid'),
  ('social',    'Social Media Management',      'Organic social presence and community', 'organic'),
  ('branding',  'Branding & Positioning',       'Messaging, differentiation and identity', 'brand'),
  ('cro',       'Conversion Rate Optimization', 'Funnel analysis, testing and conversion UX', 'build'),
  ('ai-search', 'AI Search Optimization',       'Visibility in AI assistants and answer engines', 'organic');

insert into packages (id, name, description, service_ids, ideal_for) values
  ('starter', 'Starter', 'Growth audit plus highest-priority quick wins',
   '["seo","cro"]', 'Businesses validating agency fit or with focused gaps'),
  ('growth',  'Growth',  'Ongoing SEO, content and conversion retainer',
   '["seo","content","cro"]', 'Businesses ready to compound organic growth'),
  ('scale',   'Scale',   'Full-funnel: organic, paid, social and AI-search',
   '["seo","content","paid","social","ai-search","branding"]', 'Businesses investing across every channel');
