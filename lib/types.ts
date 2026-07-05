// Domain types shared across the pipeline, store and UI.

export type AnalysisStatus = 'pending' | 'running' | 'completed' | 'failed';

export type StageKey =
  | 'validate'
  | 'crawl'
  | 'business_profile'
  | 'competitor_discovery'
  | 'competitor_analysis'
  | 'scoring'
  | 'opportunities'
  | 'outputs';

export interface StageState {
  key: StageKey;
  label: string;
  status: AnalysisStatus;
  startedAt?: string;
  finishedAt?: string;
  error?: string;
  note?: string; // e.g. "34 pages crawled"
}

export interface Analysis {
  id: string;
  domain: string; // normalized origin
  status: AnalysisStatus;
  currentStage?: StageKey;
  stages: StageState[];
  error?: string;
  createdAt: string;
  finishedAt?: string;
}

export type PageType = 'home' | 'service' | 'product' | 'blog' | 'about' | 'contact' | 'other';

export interface ExtractedPage {
  url: string;
  pageType: PageType;
  title: string;
  metaDescription: string;
  h1: string[];
  h2: string[];
  h3: string[];
  bodyText: string; // truncated body text
  wordCount: number;
  internalLinks: string[];
  externalLinks: string[];
  images: { src: string; alt: string }[];
  ctas: string[]; // button/link labels that look like calls to action
  forms: { fields: number; hasEmail: boolean }[];
  schemaTypes: string[]; // schema.org @type values
  socialLinks: string[];
  emails: string[];
  phones: string[];
}

export interface BusinessProfile {
  industry: string;
  model: 'B2B' | 'B2C' | 'B2B2C';
  services: string[];
  products: string[];
  audience: string;
  locations: string[];
  usp: string;
  positioning: string;
  summary: string;
}

export interface CompetitorCandidate {
  domain: string;
  name: string;
  rank: number; // 1..10 after ranking
  relevance: number; // 0..1
  deepAnalyzed: boolean;
  source: string; // query that surfaced it
  synthetic: boolean; // analysis data is synthetic (mock mode or unreachable site)
}

export type DimensionKey =
  | 'website_quality'
  | 'seo'
  | 'content'
  | 'social'
  | 'brand'
  | 'trust'
  | 'conversion'
  | 'ai_readiness';

export const DIMENSIONS: { key: DimensionKey; label: string }[] = [
  { key: 'website_quality', label: 'Website Quality' },
  { key: 'seo', label: 'SEO Basics' },
  { key: 'content', label: 'Content Depth' },
  { key: 'social', label: 'Social Presence' },
  { key: 'brand', label: 'Brand Positioning' },
  { key: 'trust', label: 'Trust Signals' },
  { key: 'conversion', label: 'Conversion Strength' },
  { key: 'ai_readiness', label: 'AI Search Readiness' },
];

export interface Finding {
  label: string;
  severity: 'good' | 'warn' | 'bad';
  detail: string;
}

export interface DimensionScore {
  entity: string; // 'client' | competitor domain
  dimension: DimensionKey;
  score: number; // 0..100
  findings: Finding[];
}

export interface Opportunity {
  id: string;
  title: string;
  dimension: DimensionKey;
  category: 'quick_win' | 'strategic' | 'foundational';
  impact: number; // 1..5
  effort: number; // 1..5
  confidence: number; // 0..1
  priority: number; // impact * confidence / effort
  serviceIds: string[];
  clientSummary: string; // safe for client-facing docs
  internalSteps: string[]; // playbook only
}

export interface Service {
  id: string;
  name: string;
  description: string;
  category: string;
}

export interface Package {
  id: string;
  name: string;
  description: string;
  serviceIds: string[];
  idealFor: string;
}

// ------------------------------------------------------------- output docs

export interface ClientReport {
  type: 'client_report';
  executiveSummary: string;
  currentState: { narrative: string; scores: { dimension: string; score: number }[] };
  competitorSnapshot: {
    narrative: string;
    competitors: { name: string; domain: string; standsOutFor: string }[];
  };
  keyGaps: { title: string; businessImpact: string }[];
  opportunities: { title: string; whyItMatters: string; expectedImpact: string }[];
  roadmap90: { phase: string; window: string; themes: string[] }[];
  recommendedServices: { name: string; rationale: string }[];
}

export interface Playbook {
  type: 'playbook';
  pageFixes: { url: string; issue: string; fix: string }[];
  seoTasks: string[];
  contentRecommendations: string[];
  technicalTasks: string[];
  competitorInsights: { competitor: string; insight: string }[];
  suggestedKeywords: string[];
  suggestedPages: { title: string; purpose: string }[];
  socialContentIdeas: string[];
  executionChecklist: { task: string; owner: string; phase: string }[];
}

export interface Proposal {
  type: 'proposal';
  scopeOfWork: { area: string; description: string }[];
  timeline: { phase: string; window: string; focus: string }[];
  deliverables: string[];
  expectedOutcomes: { metric: string; expectation: string; assumption: string }[];
  suggestedPackage: { id: string; name: string; rationale: string };
}

export type OutputDoc = ClientReport | Playbook | Proposal;
export type OutputType = OutputDoc['type'];
