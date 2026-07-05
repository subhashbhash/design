import type { SerpProvider, SerpResult } from './index';

// Deterministic mock SERP: fabricates plausible competitor domains seeded by
// the query text, so the same input always yields the same competitors.

const PREFIXES = ['pro', 'prime', 'apex', 'summit', 'metro', 'elite', 'true', 'bright', 'blue', 'first'];
const SUFFIXES = ['hub', 'works', 'group', 'partners', 'labs', 'co', 'solutions', 'point', 'edge'];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export class MockSerpProvider implements SerpProvider {
  name = 'mock';

  async search(queries: string[]): Promise<SerpResult[]> {
    const results: SerpResult[] = [];
    for (const query of queries) {
      const stem = (query.match(/[a-z]{4,}/gi)?.[0] ?? 'growth').toLowerCase();
      for (let pos = 1; pos <= 8; pos++) {
        const h = hash(`${query}:${pos}`);
        const prefix = PREFIXES[h % PREFIXES.length];
        const suffix = SUFFIXES[(h >> 4) % SUFFIXES.length];
        const domain = `${prefix}${stem.slice(0, 8)}${suffix}.com`;
        results.push({
          domain,
          title: `${prefix[0].toUpperCase()}${prefix.slice(1)} ${stem[0].toUpperCase()}${stem.slice(1)} ${suffix[0].toUpperCase()}${suffix.slice(1)}`,
          url: `https://${domain}/`,
          query,
          position: pos,
        });
      }
    }
    return results;
  }
}
