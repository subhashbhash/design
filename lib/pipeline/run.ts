import { randomUUID } from 'crypto';
import { crawlSite } from '../crawler/crawl';
import { synthesizeSite } from '../crawler/synthetic';
import { analyzeCompetitor, discoverCompetitors } from '../engines/competitors';
import { computeGaps } from '../engines/opportunities';
import { scoreEntity } from '../engines/scoring';
import { getAiProvider } from '../providers/ai';
import { getStore } from '../store';
import { Analysis, DimensionScore, StageKey, StageState } from '../types';

export const STAGES: { key: StageKey; label: string }[] = [
  { key: 'validate', label: 'Validate URL' },
  { key: 'crawl', label: 'Crawl website' },
  { key: 'business_profile', label: 'Identify business' },
  { key: 'competitor_discovery', label: 'Discover competitors' },
  { key: 'competitor_analysis', label: 'Analyze competitors' },
  { key: 'scoring', label: 'Score dimensions' },
  { key: 'opportunities', label: 'Find opportunities' },
  { key: 'outputs', label: 'Generate documents' },
];

export function newAnalysis(domain: string): Analysis {
  return {
    id: randomUUID(),
    domain,
    status: 'pending',
    stages: STAGES.map((s) => ({ ...s, status: 'pending' as const })),
    createdAt: new Date().toISOString(),
  };
}

// In-process pipeline runner. Fire-and-forget from the API route; the UI
// polls analysis state. (Queue/worker split is the M6 upgrade path.)
export async function runPipeline(analysisId: string): Promise<void> {
  const store = getStore();
  const ai = getAiProvider();
  const analysis = await store.getAnalysis(analysisId);
  if (!analysis) throw new Error(`Analysis ${analysisId} not found`);

  let stages: StageState[] = analysis.stages;

  const setStage = async (key: StageKey, patch: Partial<StageState>) => {
    stages = stages.map((s) => (s.key === key ? { ...s, ...patch } : s));
    await store.updateAnalysis(analysisId, {
      stages,
      currentStage: key,
      status: 'running',
    });
  };

  const runStage = async <T>(key: StageKey, fn: () => Promise<T>): Promise<T> => {
    await setStage(key, { status: 'running', startedAt: new Date().toISOString() });
    try {
      const result = await fn();
      await setStage(key, { status: 'completed', finishedAt: new Date().toISOString() });
      return result;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      await setStage(key, { status: 'failed', error: message, finishedAt: new Date().toISOString() });
      await store.updateAnalysis(analysisId, {
        status: 'failed',
        error: `${key}: ${message}`,
        finishedAt: new Date().toISOString(),
      });
      throw e;
    }
  };

  const note = async (key: StageKey, text: string) => setStage(key, { note: text });

  try {
    // URL was validated & normalized before the analysis row was created.
    await runStage('validate', async () => {});

    const clientPages = await runStage('crawl', async () => {
      const pages =
        process.env.MOCK_MODE === '1'
          ? synthesizeSite(analysis.domain)
          : await crawlSite(analysis.domain);
      if (!pages.length) throw new Error('No crawlable pages found.');
      await store.savePages(analysisId, 'client', pages);
      await note('crawl', `${pages.length} pages crawled`);
      return pages;
    });

    const profile = await runStage('business_profile', async () => {
      const p = await ai.identifyBusinessProfile({ domain: analysis.domain, pages: clientPages });
      await store.saveProfile(analysisId, p);
      await note('business_profile', `${p.industry} · ${p.model}`);
      return p;
    });

    const competitors = await runStage('competitor_discovery', async () => {
      const found = await discoverCompetitors(analysis.domain, profile);
      await store.saveCompetitors(analysisId, found);
      await note('competitor_discovery', `${found.length} competitors ranked`);
      return found;
    });

    const competitorPages = await runStage('competitor_analysis', async () => {
      const results = new Map<string, Awaited<ReturnType<typeof analyzeCompetitor>>>();
      for (const c of competitors.filter((c) => c.deepAnalyzed)) {
        const r = await analyzeCompetitor(c, profile);
        c.synthetic = r.synthetic;
        results.set(c.domain, r);
        await store.savePages(analysisId, c.domain, r.pages);
        await note('competitor_analysis', `${results.size}/5 analyzed`);
      }
      await store.saveCompetitors(analysisId, competitors); // persist synthetic flags
      return results;
    });

    const { clientScores, competitorScores } = await runStage('scoring', async () => {
      const clientScores = scoreEntity('client', clientPages);
      const competitorScores: DimensionScore[] = [...competitorPages.entries()].flatMap(
        ([domain, r]) => scoreEntity(domain, r.pages),
      );
      await store.saveScores(analysisId, [...clientScores, ...competitorScores]);
      return { clientScores, competitorScores };
    });

    const opportunities = await runStage('opportunities', async () => {
      const gaps = computeGaps(clientScores, competitorScores);
      const services = await store.getServices();
      const opps = await ai.generateOpportunities({ profile, gaps, services });
      opps.sort((a, b) => b.priority - a.priority);
      await store.saveOpportunities(analysisId, opps);
      await note('opportunities', `${opps.length} opportunities scored`);
      return opps;
    });

    await runStage('outputs', async () => {
      const services = await store.getServices();
      const packages = await store.getPackages();

      // Information boundary: client-facing generators never receive
      // internal execution steps.
      const clientSafeOpps = opportunities.map(({ internalSteps, ...rest }) => rest);
      const base = {
        domain: analysis.domain,
        profile,
        clientScores,
        competitorScores,
        competitors,
        services,
        packages,
      };

      const [report, playbook, proposal] = await Promise.all([
        ai.generateClientReport({ ...base, opportunities: clientSafeOpps }),
        ai.generatePlaybook({ ...base, opportunities, clientPages }),
        ai.generateProposal({ ...base, opportunities: clientSafeOpps }),
      ]);
      await store.saveOutput(analysisId, report);
      await store.saveOutput(analysisId, playbook);
      await store.saveOutput(analysisId, proposal);
    });

    await store.updateAnalysis(analysisId, {
      status: 'completed',
      currentStage: undefined,
      finishedAt: new Date().toISOString(),
    });
  } catch (e) {
    // Stage-level handler already marked the analysis failed; log for ops.
    console.error(`[pipeline] analysis ${analysisId} failed:`, e);
  }
}
