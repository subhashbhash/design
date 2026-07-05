import Anthropic from '@anthropic-ai/sdk';
import {
  BusinessProfile,
  ClientReport,
  Opportunity,
  Playbook,
  Proposal,
} from '../../types';
import type {
  AiProvider,
  DocContext,
  OpportunityInput,
  PlaybookContext,
  ProfileInput,
} from './index';
import { MockAiProvider } from './mock';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5';

// Claude-backed provider. Every method degrades to the deterministic mock on
// API/parse failure so a pipeline run never dies because of a flaky call.
export class ClaudeProvider implements AiProvider {
  name = 'claude';
  private client = new Anthropic(); // reads ANTHROPIC_API_KEY
  private fallback = new MockAiProvider();

  private async json<T>(system: string, user: string, maxTokens = 4096): Promise<T> {
    const res = await this.client.messages.create({
      model: MODEL,
      max_tokens: maxTokens,
      system: `${system}\nRespond with ONLY a valid JSON object — no prose, no markdown fences.`,
      messages: [{ role: 'user', content: user }],
    });
    const text = res.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('No JSON in model response');
    return JSON.parse(match[0]) as T;
  }

  async identifyBusinessProfile(input: ProfileInput): Promise<BusinessProfile> {
    try {
      const pages = input.pages.slice(0, 20).map((p) => ({
        url: p.url,
        type: p.pageType,
        title: p.title,
        meta: p.metaDescription,
        h1: p.h1,
        h2: p.h2.slice(0, 8),
        excerpt: p.bodyText.slice(0, 600),
      }));
      return await this.json<BusinessProfile>(
        `You are a business analyst at a growth agency. From crawled website data, produce a business profile as JSON with keys: industry (string), model ("B2B"|"B2C"|"B2B2C"), services (string[]), products (string[]), audience (string), locations (string[]), usp (string), positioning (string), summary (string, 2-3 sentences).`,
        JSON.stringify({ domain: input.domain, pages }),
      );
    } catch (e) {
      console.warn('[claude] profile failed, using mock:', e);
      return this.fallback.identifyBusinessProfile(input);
    }
  }

  async generateOpportunities(input: OpportunityInput): Promise<Opportunity[]> {
    try {
      const raw = await this.json<{ opportunities: Omit<Opportunity, 'id' | 'priority'>[] }>(
        `You are a growth strategist. Given a business profile and scored gaps vs competitors, produce {"opportunities": [...]}. Each opportunity: title, dimension (the gap's dimension key), category ("quick_win"|"strategic"|"foundational"), impact (1-5), effort (1-5), confidence (0-1), serviceIds (subset of provided service ids), clientSummary (client-safe: business impact only, NO implementation detail), internalSteps (4-6 concrete execution steps for the agency team). One opportunity per gap.`,
        JSON.stringify(input),
        8192,
      );
      return raw.opportunities.map((o, i) => ({
        ...o,
        id: `opp-${o.dimension}-${i}`,
        priority: Math.round(((o.impact * o.confidence) / Math.max(1, o.effort)) * 100) / 100,
      }));
    } catch (e) {
      console.warn('[claude] opportunities failed, using mock:', e);
      return this.fallback.generateOpportunities(input);
    }
  }

  async generateClientReport(ctx: DocContext): Promise<ClientReport> {
    try {
      const doc = await this.json<ClientReport>(
        `You write client-facing growth reports for the agency Prectar. Produce a JSON ClientReport with keys: executiveSummary (string), currentState {narrative, scores:[{dimension,score}]}, competitorSnapshot {narrative, competitors:[{name,domain,standsOutFor}]}, keyGaps:[{title,businessImpact}], opportunities:[{title,whyItMatters,expectedImpact}], roadmap90:[{phase,window,themes:string[]}], recommendedServices:[{name,rationale}]. STRICT RULE: diagnose problems and business impact, but NEVER include implementation instructions, keyword lists, or page-level fixes — those are sold separately. Set "type":"client_report".`,
        JSON.stringify(ctx),
        8192,
      );
      return { ...doc, type: 'client_report' };
    } catch (e) {
      console.warn('[claude] report failed, using mock:', e);
      return this.fallback.generateClientReport(ctx);
    }
  }

  async generatePlaybook(ctx: PlaybookContext): Promise<Playbook> {
    try {
      const slim = { ...ctx, clientPages: ctx.clientPages.slice(0, 40).map((p) => ({ ...p, bodyText: p.bodyText.slice(0, 300) })) };
      const doc = await this.json<Playbook>(
        `You write internal execution playbooks for the agency team. Produce JSON with keys: pageFixes:[{url,issue,fix}], seoTasks:string[], contentRecommendations:string[], technicalTasks:string[], competitorInsights:[{competitor,insight}], suggestedKeywords:string[], suggestedPages:[{title,purpose}], socialContentIdeas:string[], executionChecklist:[{task,owner,phase}]. Be maximally specific and actionable — exact pages, exact keywords. Set "type":"playbook".`,
        JSON.stringify(slim),
        8192,
      );
      return { ...doc, type: 'playbook' };
    } catch (e) {
      console.warn('[claude] playbook failed, using mock:', e);
      return this.fallback.generatePlaybook(ctx);
    }
  }

  async generateProposal(ctx: DocContext): Promise<Proposal> {
    try {
      const doc = await this.json<Proposal>(
        `You write sales proposals for the agency Prectar. Produce JSON with keys: scopeOfWork:[{area,description}], timeline:[{phase,window,focus}], deliverables:string[], expectedOutcomes:[{metric,expectation,assumption}] (every outcome MUST state its assumption; never guarantee results), suggestedPackage:{id,name,rationale} (choose from provided packages). Client-safe: no implementation detail. Set "type":"proposal".`,
        JSON.stringify(ctx),
        8192,
      );
      return { ...doc, type: 'proposal' };
    } catch (e) {
      console.warn('[claude] proposal failed, using mock:', e);
      return this.fallback.generateProposal(ctx);
    }
  }
}
