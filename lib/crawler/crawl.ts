import { ExtractedPage } from '../types';
import { extractPage } from './extract';
import { USER_AGENT } from './validate';

const SKIP_EXT = /\.(pdf|jpg|jpeg|png|gif|webp|svg|ico|css|js|zip|mp4|mp3|webm|woff2?|xml|json)(\?|$)/i;

export interface CrawlOptions {
  maxPages?: number;
  delayMs?: number;
  timeoutMs?: number;
  onProgress?: (crawled: number, queued: number) => void;
}

async function loadRobotsDisallows(origin: string): Promise<string[]> {
  try {
    const res = await fetch(`${origin}/robots.txt`, {
      signal: AbortSignal.timeout(5_000),
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!res.ok) return [];
    const text = await res.text();
    const disallows: string[] = [];
    let applies = false;
    for (const line of text.split('\n')) {
      const [key, ...rest] = line.split(':');
      const value = rest.join(':').trim();
      const k = key.trim().toLowerCase();
      if (k === 'user-agent') applies = value === '*';
      else if (applies && k === 'disallow' && value) disallows.push(value);
    }
    return disallows;
  } catch {
    return [];
  }
}

function normalize(u: string): string {
  const url = new URL(u);
  url.hash = '';
  url.search = ''; // treat query variants as one page for analysis purposes
  let s = url.href;
  if (s.endsWith('/') && url.pathname !== '/') s = s.slice(0, -1);
  return s;
}

// Polite same-origin BFS crawl with per-page extraction.
export async function crawlSite(origin: string, opts: CrawlOptions = {}): Promise<ExtractedPage[]> {
  const maxPages = opts.maxPages ?? Number(process.env.CRAWL_MAX_PAGES ?? 100);
  const delayMs = opts.delayMs ?? Number(process.env.CRAWL_DELAY_MS ?? 250);
  const timeoutMs = opts.timeoutMs ?? 10_000;

  const disallows = await loadRobotsDisallows(origin);
  const isAllowed = (u: string) => {
    const path = new URL(u).pathname;
    return !disallows.some((d) => path.startsWith(d));
  };

  const queue: string[] = [normalize(`${origin}/`)];
  const seen = new Set<string>(queue);
  const pages: ExtractedPage[] = [];
  let failures = 0;

  while (queue.length > 0 && pages.length < maxPages && failures < 15) {
    const url = queue.shift()!;
    if (!isAllowed(url)) continue;

    try {
      const res = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
      });
      const type = res.headers.get('content-type') ?? '';
      if (!res.ok || !type.includes('text/html')) {
        failures++;
        continue;
      }
      const html = await res.text();
      const page = extractPage(url, html);
      pages.push(page);
      opts.onProgress?.(pages.length, queue.length);

      for (const link of page.internalLinks) {
        if (SKIP_EXT.test(link)) continue;
        const n = normalize(link);
        if (!seen.has(n) && seen.size < maxPages * 5) {
          seen.add(n);
          queue.push(n);
        }
      }
    } catch {
      failures++;
    }
    if (queue.length > 0 && pages.length < maxPages) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }

  return pages;
}
