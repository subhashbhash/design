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
import { MemoryStore } from './memory';
import { SupabaseStore } from './supabase';

// Single persistence interface. SupabaseStore is used when SUPABASE_URL is
// configured; otherwise MemoryStore keeps the app runnable with zero setup.
export interface Store {
  createAnalysis(a: Analysis): Promise<void>;
  updateAnalysis(id: string, patch: Partial<Analysis>): Promise<void>;
  getAnalysis(id: string): Promise<Analysis | null>;
  listAnalyses(): Promise<Analysis[]>;

  savePages(analysisId: string, entity: string, pages: ExtractedPage[]): Promise<void>;
  getPages(analysisId: string, entity?: string): Promise<{ entity: string; page: ExtractedPage }[]>;

  saveProfile(analysisId: string, profile: BusinessProfile): Promise<void>;
  getProfile(analysisId: string): Promise<BusinessProfile | null>;

  saveCompetitors(analysisId: string, competitors: CompetitorCandidate[]): Promise<void>;
  getCompetitors(analysisId: string): Promise<CompetitorCandidate[]>;

  saveScores(analysisId: string, scores: DimensionScore[]): Promise<void>;
  getScores(analysisId: string): Promise<DimensionScore[]>;

  saveOpportunities(analysisId: string, opportunities: Opportunity[]): Promise<void>;
  getOpportunities(analysisId: string): Promise<Opportunity[]>;

  saveOutput(analysisId: string, doc: OutputDoc): Promise<void>;
  getOutput(analysisId: string, type: OutputType): Promise<OutputDoc | null>;

  getServices(): Promise<Service[]>;
  getPackages(): Promise<Package[]>;
}

export function getStore(): Store {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL) {
    return SupabaseStore.instance();
  }
  return MemoryStore.instance();
}
