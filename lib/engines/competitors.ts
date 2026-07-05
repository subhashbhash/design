import { crawlSite } from '../crawler/crawl';
import { synthesizeSite } from '../crawler/synthetic';
import { getSerpProvider } from '../providers/serp';
import { BusinessProfile, CompetitorCandidate, ExtractedPage } from '../types';

// Domains that appear in SERPs but are never actual competitors.
const NON_COMPETITOR_HOSTS =
  /(google|facebook|instagram|linkedin|youtube|x|twitter|wikipedia|yelp|reddit|quora|amazon|ebay|etsy|tripadvisor|glassdoor|indeed|pinterest|tiktok|yellowpages|bbb|angi|thumbtack|houzz|trustpilot|clutch|medium|forbes|apple)\.(com|org|co|net)$/i;

export function buildCompetitorQueries(profile: BusinessProfile): string[] {
  const loc = profile.locations[0] ?? '';
  const services = profile.services.slice(0, 3);
  const queries = [
    `${profile.industry}${loc ? ` ${loc}` : ''}`,
    `best ${profile.industry.toLowerCase()}${loc ? ` in ${loc}` : ' companies'}`,
    ...services.map((s) => `${s}${loc ? ` ${loc}` : ''}`),
  ];
  return [...new Set(queries.map((q) => q.trim()))].slice(0, 5);
}

// Aggregate SERP results into ranked, validated competitor candidates:
// relevance = appears across multiple queries + high positions.
export async function discoverCompetitors(
  clientDomain: string,
  profile: BusinessProfile,
): Promise<CompetitorCandidate[]> {
  const serp = getSerpProvider();
  const queries = buildCompetitorQueries(profile);
  const results = await serp.search(queries);

  const clientHost = new URL(clientDomain).hostname.replace(/^www\./, '');
  const byDomain = new Map<string, { name: string; sources: Set<string>; posScore: number }>();

  for (const r of results) {
    const host = r.domain.replace(/^www\./, '');
    if (host === clientHost || host.endsWith(`.${clientHost}`)) continue;
    if (NON_COMPETITOR_HOSTS.test(host)) continue;
    const cur = byDomain.get(host) ?? { name: r.title.split(/[|\-–:]/)[0].trim() || host, sources: new Set<string>(), posScore: 0 };
    cur.sources.add(r.query);
    cur.posScore += Math.max(0, 11 - r.position);
    byDomain.set(host, cur);
  }

  const maxPos = Math.max(1, ...[...byDomain.values()].map((v) => v.posScore));
  const ranked = [...byDomain.entries()]
    .map(([domain, v]) => ({
      domain,
      name: v.name,
      relevance: Math.round(((v.sources.size / queries.length) * 0.6 + (v.posScore / maxPos) * 0.4) * 100) / 100,
      source: [...v.sources][0],
    }))
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, 10);

  return ranked.map((c, i) => ({
    ...c,
    rank: i + 1,
    deepAnalyzed: i < 5,
    synthetic: false, // set during deep analysis
  }));
}

// Lightweight deep analysis: crawl ~8 pages of the competitor site; fall back
// to a deterministic synthetic site when unreachable (always the case for
// mock-SERP domains).
export async function analyzeCompetitor(
  competitor: CompetitorCandidate,
  profile: BusinessProfile,
): Promise<{ pages: ExtractedPage[]; synthetic: boolean }> {
  const origin = `https://${competitor.domain}`;
  if (process.env.MOCK_MODE !== '1') {
    try {
      const pages = await crawlSite(origin, { maxPages: 8, delayMs: 150, timeoutMs: 8000 });
      if (pages.length >= 2) return { pages, synthetic: false };
    } catch {
      // fall through to synthetic
    }
  }
  return {
    pages: synthesizeSite(competitor.domain, {
      industry: profile.industry,
      services: profile.services,
      location: profile.locations[0],
    }),
    synthetic: true,
  };
}
