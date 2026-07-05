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
  Package,
  Service,
} from '../types';
import type { Store } from './index';

interface Db {
  analyses: Map<string, Analysis>;
  pages: Map<string, { entity: string; page: ExtractedPage }[]>;
  profiles: Map<string, BusinessProfile>;
  competitors: Map<string, CompetitorCandidate[]>;
  scores: Map<string, DimensionScore[]>;
  opportunities: Map<string, Opportunity[]>;
  outputs: Map<string, Map<OutputType, OutputDoc>>;
}

// Kept on globalThis so data survives Next.js dev-server module reloads.
const g = globalThis as unknown as { __pgiDb?: Db };

function db(): Db {
  if (!g.__pgiDb) {
    g.__pgiDb = {
      analyses: new Map(),
      pages: new Map(),
      profiles: new Map(),
      competitors: new Map(),
      scores: new Map(),
      opportunities: new Map(),
      outputs: new Map(),
    };
  }
  return g.__pgiDb;
}

export class MemoryStore implements Store {
  private static _instance: MemoryStore;
  static instance() {
    if (!this._instance) this._instance = new MemoryStore();
    return this._instance;
  }

  async createAnalysis(a: Analysis) {
    db().analyses.set(a.id, structuredClone(a));
  }

  async updateAnalysis(id: string, patch: Partial<Analysis>) {
    const cur = db().analyses.get(id);
    if (cur) db().analyses.set(id, { ...cur, ...structuredClone(patch) });
  }

  async getAnalysis(id: string) {
    const a = db().analyses.get(id);
    return a ? structuredClone(a) : null;
  }

  async listAnalyses() {
    return [...db().analyses.values()]
      .map((a) => structuredClone(a))
      .sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  }

  async savePages(analysisId: string, entity: string, pages: ExtractedPage[]) {
    const cur = db().pages.get(analysisId) ?? [];
    db().pages.set(analysisId, [...cur, ...pages.map((page) => ({ entity, page: structuredClone(page) }))]);
  }

  async getPages(analysisId: string, entity?: string) {
    const rows = db().pages.get(analysisId) ?? [];
    return structuredClone(entity ? rows.filter((r) => r.entity === entity) : rows);
  }

  async saveProfile(analysisId: string, profile: BusinessProfile) {
    db().profiles.set(analysisId, structuredClone(profile));
  }
  async getProfile(analysisId: string) {
    return structuredClone(db().profiles.get(analysisId) ?? null);
  }

  async saveCompetitors(analysisId: string, competitors: CompetitorCandidate[]) {
    db().competitors.set(analysisId, structuredClone(competitors));
  }
  async getCompetitors(analysisId: string) {
    return structuredClone(db().competitors.get(analysisId) ?? []);
  }

  async saveScores(analysisId: string, scores: DimensionScore[]) {
    const cur = db().scores.get(analysisId) ?? [];
    const keep = cur.filter(
      (s) => !scores.some((n) => n.entity === s.entity && n.dimension === s.dimension),
    );
    db().scores.set(analysisId, [...keep, ...structuredClone(scores)]);
  }
  async getScores(analysisId: string) {
    return structuredClone(db().scores.get(analysisId) ?? []);
  }

  async saveOpportunities(analysisId: string, opportunities: Opportunity[]) {
    db().opportunities.set(analysisId, structuredClone(opportunities));
  }
  async getOpportunities(analysisId: string) {
    return structuredClone(db().opportunities.get(analysisId) ?? []);
  }

  async saveOutput(analysisId: string, doc: OutputDoc) {
    const cur = db().outputs.get(analysisId) ?? new Map<OutputType, OutputDoc>();
    cur.set(doc.type, structuredClone(doc));
    db().outputs.set(analysisId, cur);
  }
  async getOutput(analysisId: string, type: OutputType) {
    return structuredClone(db().outputs.get(analysisId)?.get(type) ?? null);
  }

  async getServices(): Promise<Service[]> {
    return SERVICES;
  }
  async getPackages(): Promise<Package[]> {
    return PACKAGES;
  }
}
