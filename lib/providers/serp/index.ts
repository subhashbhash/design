// SERP provider abstraction — used for competitor discovery.
// Real providers (DataForSEO, SerpAPI) are selected automatically when their
// credentials are present; otherwise the deterministic mock is used.

export interface SerpResult {
  domain: string; // bare host, e.g. acme.com
  title: string;
  url: string;
  query: string; // the query that surfaced it
  position: number;
}

export interface SerpProvider {
  name: string;
  search(queries: string[]): Promise<SerpResult[]>;
}

import { MockSerpProvider } from './mock';
import { DataForSeoProvider } from './dataforseo';
import { SerpApiProvider } from './serpapi';

export function getSerpProvider(): SerpProvider {
  const forced = process.env.SERP_PROVIDER; // 'dataforseo' | 'serpapi' | 'mock'
  if (forced === 'mock') return new MockSerpProvider();
  if (forced === 'dataforseo' || (!forced && process.env.DATAFORSEO_LOGIN)) return new DataForSeoProvider();
  if (forced === 'serpapi' || (!forced && process.env.SERPAPI_KEY)) return new SerpApiProvider();
  return new MockSerpProvider();
}
