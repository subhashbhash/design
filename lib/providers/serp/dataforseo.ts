import type { SerpProvider, SerpResult } from './index';

// DataForSEO Google organic SERP provider. Active when DATAFORSEO_LOGIN and
// DATAFORSEO_PASSWORD are set.
export class DataForSeoProvider implements SerpProvider {
  name = 'dataforseo';

  async search(queries: string[]): Promise<SerpResult[]> {
    const login = process.env.DATAFORSEO_LOGIN;
    const password = process.env.DATAFORSEO_PASSWORD;
    if (!login || !password) throw new Error('DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD not set');
    const auth = Buffer.from(`${login}:${password}`).toString('base64');

    const res = await fetch('https://api.dataforseo.com/v3/serp/google/organic/live/regular', {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(
        queries.map((q) => ({ keyword: q, language_code: 'en', location_code: 2840, depth: 10 })),
      ),
    });
    if (!res.ok) throw new Error(`DataForSEO ${res.status}`);
    const data = (await res.json()) as any;

    const results: SerpResult[] = [];
    for (const task of data.tasks ?? []) {
      const query = task?.data?.keyword ?? '';
      for (const item of task?.result?.[0]?.items ?? []) {
        if (item.type !== 'organic' || !item.url) continue;
        try {
          const u = new URL(item.url);
          results.push({
            domain: u.hostname.replace(/^www\./, ''),
            title: item.title ?? '',
            url: item.url,
            query,
            position: item.rank_absolute ?? 0,
          });
        } catch {
          // skip malformed URLs
        }
      }
    }
    return results;
  }
}
