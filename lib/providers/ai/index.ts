import {
  BusinessProfile,
  ClientReport,
  CompetitorCandidate,
  DimensionKey,
  DimensionScore,
  ExtractedPage,
  Opportunity,
  Package,
  Playbook,
  Proposal,
  Service,
} from '../../types';

// ---------------------------------------------------------------- contracts

export interface ProfileInput {
  domain: string;
  pages: ExtractedPage[];
}

export interface Gap {
  dimension: DimensionKey;
  label: string;
  detail: string;
  clientScore: number;
  topCompetitorScore: number;
}

export interface OpportunityInput {
  profile: BusinessProfile;
  gaps: Gap[];
  services: Service[];
}

// Everything generators may need. `opportunities` here is the CLIENT-SAFE
// projection (no internal steps) — used for the client report and proposal.
export interface DocContext {
  domain: string;
  profile: BusinessProfile;
  clientScores: DimensionScore[];
  competitorScores: DimensionScore[];
  competitors: CompetitorCandidate[];
  opportunities: Omit<Opportunity, 'internalSteps'>[];
  services: Service[];
  packages: Package[];
}

// The playbook additionally receives internal steps and raw page data.
export interface PlaybookContext extends Omit<DocContext, 'opportunities'> {
  opportunities: Opportunity[];
  clientPages: ExtractedPage[];
}

export interface AiProvider {
  name: string;
  identifyBusinessProfile(input: ProfileInput): Promise<BusinessProfile>;
  generateOpportunities(input: OpportunityInput): Promise<Opportunity[]>;
  generateClientReport(ctx: DocContext): Promise<ClientReport>;
  generatePlaybook(ctx: PlaybookContext): Promise<Playbook>;
  generateProposal(ctx: DocContext): Promise<Proposal>;
}

// ------------------------------------------------------------------ factory

import { MockAiProvider } from './mock';
import { ClaudeProvider } from './claude';

export function getAiProvider(): AiProvider {
  const forced = process.env.AI_PROVIDER; // 'claude' | 'mock'
  if (forced === 'mock') return new MockAiProvider();
  if (process.env.ANTHROPIC_API_KEY) return new ClaudeProvider();
  return new MockAiProvider();
}
