// URL validation & normalization. Returns the normalized origin or throws
// with a user-facing message.
export async function validateUrl(input: string): Promise<string> {
  let raw = input.trim();
  if (!raw) throw new Error('Please enter a URL.');
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('That does not look like a valid URL.');
  }
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname)) {
    throw new Error(`"${url.hostname}" is not a valid domain.`);
  }
  const isLocal =
    url.hostname === 'localhost' ||
    /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname) ||
    url.hostname.endsWith('.local') ||
    url.hostname.endsWith('.internal');
  if (isLocal) throw new Error('Local and internal addresses cannot be analyzed.');

  // Reachability probe (skipped in mock mode so demos work offline).
  if (process.env.MOCK_MODE !== '1') {
    try {
      const res = await fetch(url.origin, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(10_000),
        headers: { 'User-Agent': USER_AGENT },
      });
      if (res.status >= 500) throw new Error(`Site responded with HTTP ${res.status}.`);
      // Follow cross-host redirects (e.g. domain.com -> www.domain.com)
      const finalUrl = new URL(res.url);
      return finalUrl.origin;
    } catch (e) {
      if (e instanceof Error && e.message.startsWith('Site responded')) throw e;
      throw new Error(`Could not reach ${url.origin} — check the URL and try again.`);
    }
  }
  return url.origin;
}

export const USER_AGENT =
  'Mozilla/5.0 (compatible; PrectarGrowthIntelligence/1.0; +https://prectar.com)';
