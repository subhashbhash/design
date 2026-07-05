import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { PACKAGES, SERVICES } from '../catalog';
import {
  Analysis,
  BusinessProfile,
  CompetitorCandidate,
  DimensionScore,
  ExtractedPage,
  Opportunity,
  OutputDoc,
  OutputType,
} from '../types';
import type { Store } from './index';

// Server-side Supabase persistence. The pipeline runs on the server, so the
// service-role key is preferred (bypasses RLS); the anon key works for
// development if RLS policies allow it.
function client(): SupabaseClient {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key, { auth: { persistSession: false } });
}

function toAnalysis(row: any): Analysis {
  return {
    id: row.id,
    domain: row.domain,
    status: row.status,
    currentStage: row.current_stage ?? undefined,
    stages: row.stages ?? [],
    error: row.error ?? undefined,
    createdAt: row.created_at,
    finishedAt: row.finished_at ?? undefined,
  };
}

export class SupabaseStore implements Store {
  private static _instance: SupabaseStore;
  static instance() {
    if (!this._instance) this._instance = new SupabaseStore();
    return this._instance;
  }
  private db = client();

  private async run<T>(p: PromiseLike<{ data: T; error: any }>): Promise<T> {
    const { data, error } = await p;
    if (error) throw new Error(`Supabase: ${error.message}`);
    return data;
  }

  async createAnalysis(a: Analysis) {
    await this.run(
      this.db.from('analyses').insert({
        id: a.id,
        domain: a.domain,
        status: a.status,
        current_stage: a.currentStage ?? null,
        stages: a.stages,
        created_at: a.createdAt,
      }),
    );
  }

  async updateAnalysis(id: string, patch: Partial<Analysis>) {
    const row: Record<string, unknown> = {};
    if (patch.status !== undefined) row.status = patch.status;
    if (patch.currentStage !== undefined) row.current_stage = patch.currentStage;
    if (patch.stages !== undefined) row.stages = patch.stages;
    if (patch.error !== undefined) row.error = patch.error;
    if (patch.finishedAt !== undefined) row.finished_at = patch.finishedAt;
    await this.run(this.db.from('analyses').update(row).eq('id', id));
  }

  async getAnalysis(id: string) {
    const rows = await this.run(this.db.from('analyses').select('*').eq('id', id).limit(1));
    return rows?.[0] ? toAnalysis(rows[0]) : null;
  }

  async listAnalyses() {
    const rows = await this.run(
      this.db.from('analyses').select('*').order('created_at', { ascending: false }).limit(100),
    );
    return (rows ?? []).map(toAnalysis);
  }

  async savePages(analysisId: string, entity: string, pages: ExtractedPage[]) {
    if (!pages.length) return;
    await this.run(
      this.db.from('pages').insert(
        pages.map((p) => ({
          analysis_id: analysisId,
          entity,
          url: p.url,
          page_type: p.pageType,
          data: p,
        })),
      ),
    );
  }

  async getPages(analysisId: string, entity?: string) {
    let q = this.db.from('pages').select('entity,data').eq('analysis_id', analysisId);
    if (entity) q = q.eq('entity', entity);
    const rows = await this.run(q);
    return (rows ?? []).map((r: any) => ({ entity: r.entity, page: r.data as ExtractedPage }));
  }

  async saveProfile(analysisId: string, p: BusinessProfile) {
    await this.run(
      this.db.from('business_profiles').upsert({
        analysis_id: analysisId,
        industry: p.industry,
        model: p.model,
        services: p.services,
        products: p.products,
        audience: p.audience,
        locations: p.locations,
        usp: p.usp,
        positioning: p.positioning,
        summary: p.summary,
      }),
    );
  }

  async getProfile(analysisId: string) {
    const rows = await this.run(
      this.db.from('business_profiles').select('*').eq('analysis_id', analysisId).limit(1),
    );
    const r = rows?.[0];
    if (!r) return null;
    return {
      industry: r.industry,
      model: r.model,
      services: r.services ?? [],
      products: r.products ?? [],
      audience: r.audience,
      locations: r.locations ?? [],
      usp: r.usp,
      positioning: r.positioning,
      summary: r.summary,
    } as BusinessProfile;
  }

  async saveCompetitors(analysisId: string, competitors: CompetitorCandidate[]) {
    await this.run(this.db.from('competitors').delete().eq('analysis_id', analysisId));
    if (!competitors.length) return;
    await this.run(
      this.db.from('competitors').insert(
        competitors.map((c) => ({
          analysis_id: analysisId,
          domain: c.domain,
          name: c.name,
          rank: c.rank,
          relevance: c.relevance,
          deep_analyzed: c.deepAnalyzed,
          source: c.source,
          synthetic: c.synthetic,
        })),
      ),
    );
  }

  async getCompetitors(analysisId: string) {
    const rows = await this.run(
      this.db.from('competitors').select('*').eq('analysis_id', analysisId).order('rank'),
    );
    return (rows ?? []).map((r: any) => ({
      domain: r.domain,
      name: r.name,
      rank: r.rank,
      relevance: Number(r.relevance),
      deepAnalyzed: r.deep_analyzed,
      source: r.source,
      synthetic: r.synthetic,
    }));
  }

  async saveScores(analysisId: string, scores: DimensionScore[]) {
    if (!scores.length) return;
    await this.run(
      this.db.from('dimension_scores').upsert(
        scores.map((s) => ({
          analysis_id: analysisId,
          entity: s.entity,
          dimension: s.dimension,
          score: s.score,
          findings: s.findings,
        })),
        { onConflict: 'analysis_id,entity,dimension' },
      ),
    );
  }

  async getScores(analysisId: string) {
    const rows = await this.run(
      this.db.from('dimension_scores').select('*').eq('analysis_id', analysisId),
    );
    return (rows ?? []).map((r: any) => ({
      entity: r.entity,
      dimension: r.dimension,
      score: r.score,
      findings: r.findings ?? [],
    }));
  }

  async saveOpportunities(analysisId: string, opportunities: Opportunity[]) {
    await this.run(this.db.from('opportunities').delete().eq('analysis_id', analysisId));
    if (!opportunities.length) return;
    await this.run(
      this.db.from('opportunities').insert(
        opportunities.map((o) => ({
          id: o.id,
          analysis_id: analysisId,
          title: o.title,
          dimension: o.dimension,
          category: o.category,
          impact: o.impact,
          effort: o.effort,
          confidence: o.confidence,
          priority: o.priority,
          service_ids: o.serviceIds,
          client_summary: o.clientSummary,
          internal_steps: o.internalSteps,
        })),
      ),
    );
  }

  async getOpportunities(analysisId: string) {
    const rows = await this.run(
      this.db
        .from('opportunities')
        .select('*')
        .eq('analysis_id', analysisId)
        .order('priority', { ascending: false }),
    );
    return (rows ?? []).map((r: any) => ({
      id: r.id,
      title: r.title,
      dimension: r.dimension,
      category: r.category,
      impact: r.impact,
      effort: r.effort,
      confidence: Number(r.confidence),
      priority: Number(r.priority),
      serviceIds: r.service_ids ?? [],
      clientSummary: r.client_summary,
      internalSteps: r.internal_steps ?? [],
    }));
  }

  async saveOutput(analysisId: string, doc: OutputDoc) {
    await this.run(
      this.db
        .from('outputs')
        .upsert(
          { analysis_id: analysisId, type: doc.type, content: doc },
          { onConflict: 'analysis_id,type' },
        ),
    );
  }

  async getOutput(analysisId: string, type: OutputType) {
    const rows = await this.run(
      this.db.from('outputs').select('content').eq('analysis_id', analysisId).eq('type', type).limit(1),
    );
    return (rows?.[0]?.content as OutputDoc) ?? null;
  }

  async getServices() {
    const rows = await this.run(this.db.from('services').select('*').eq('active', true));
    if (!rows?.length) return SERVICES;
    return rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      description: r.description ?? '',
      category: r.category ?? '',
    }));
  }

  async getPackages() {
    const rows = await this.run(this.db.from('packages').select('*'));
    if (!rows?.length) return PACKAGES;
    return rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      description: r.description ?? '',
      serviceIds: r.service_ids ?? [],
      idealFor: r.ideal_for ?? '',
    }));
  }
}
