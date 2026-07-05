import type { SerpProvider, SerpResult } from './index';

// SerpAPI (serpapi.com) provider. Active when SERPAPI_KEY is set.
export class SerpApiProvider implements SerpProvider {
  name = 'serpapi';

  async search(queries: string[]): Promise<SerpResult[]> {
    const key = process.env.SERPAPI_KEY;
    if (!key) throw new Error('SERPAPI_KEY is not set');
    const results: SerpResult[] = [];
    for (const query of queries) {
      const url = `https://serpapi.com/search.json?engine=google&num=10&q=${encodeURIComponent(query)}&api_key=${key}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`SerpAPI ${res.status} for "${query}"`);
      const data = (await res.json()) as { organic_results?: { link: string; title: string; position: number }[] };
      for (const r of data.organic_results ?? []) {
        try {
          const u = new URL(r.link);
          results.push({
            domain: u.hostname.replace(/^www\./, ''),
            title: r.title,
            url: r.link,
            query,
            position: r.position,
          });
        } catch {
          // skip malformed URLs
        }
      }
    }
    return results;
  }
}
