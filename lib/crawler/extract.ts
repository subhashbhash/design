import * as cheerio from 'cheerio';
import { ExtractedPage, PageType } from '../types';

const SOCIAL_HOSTS = [
  'facebook.com', 'instagram.com', 'linkedin.com', 'twitter.com', 'x.com',
  'youtube.com', 'tiktok.com', 'pinterest.com', 'threads.net',
];

const CTA_PATTERN =
  /\b(get started|get a quote|free quote|contact us|book now|book a|schedule|request|call us|call now|start free|free trial|sign up|subscribe|buy now|shop now|order now|enquire|inquire|get in touch|talk to|hire us|apply now|download|learn more)\b/i;

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}/g;

function classifyPage(url: string, $: cheerio.CheerioAPI): PageType {
  const path = new URL(url).pathname.toLowerCase();
  if (path === '/' || path === '') return 'home';
  if (/\b(blog|news|article|post|insights|resources)\b/.test(path)) return 'blog';
  if (/\b(about|team|company|story|who-we-are)\b/.test(path)) return 'about';
  if (/\b(contact|get-in-touch|locations?)\b/.test(path)) return 'contact';
  if (/\b(product|shop|store|item)\b/.test(path)) return 'product';
  if (/\b(service|solution|what-we-do|treatment|practice-area|offering)\b/.test(path)) return 'service';
  if ($('article').length > 0 && $('time, .date, [datetime]').length > 0) return 'blog';
  return 'other';
}

function collectSchemaTypes($: cheerio.CheerioAPI): string[] {
  const types = new Set<string>();
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).text());
      const walk = (node: unknown) => {
        if (Array.isArray(node)) return node.forEach(walk);
        if (node && typeof node === 'object') {
          const t = (node as Record<string, unknown>)['@type'];
          if (typeof t === 'string') types.add(t);
          if (Array.isArray(t)) t.forEach((x) => typeof x === 'string' && types.add(x));
          Object.values(node).forEach(walk);
        }
      };
      walk(data);
    } catch {
      // malformed JSON-LD — ignore
    }
  });
  $('[itemtype]').each((_, el) => {
    const t = $(el).attr('itemtype')?.split('/').pop();
    if (t) types.add(t);
  });
  return [...types];
}

export function extractPage(url: string, html: string): ExtractedPage {
  const $ = cheerio.load(html);
  const origin = new URL(url).origin;

  $('script, style, noscript, svg').remove();

  const text = (sel: string) =>
    $(sel)
      .map((_, el) => $(el).text().trim())
      .get()
      .filter(Boolean);

  const internalLinks: string[] = [];
  const externalLinks: string[] = [];
  const socialLinks = new Set<string>();
  const ctas = new Set<string>();

  $('a[href]').each((_, el) => {
    const href = $(el).attr('href') ?? '';
    const label = $(el).text().trim().slice(0, 80);
    let abs: URL;
    try {
      abs = new URL(href, url);
    } catch {
      return;
    }
    if (!/^https?:$/.test(abs.protocol)) return;
    const host = abs.hostname.replace(/^www\./, '');
    if (SOCIAL_HOSTS.some((s) => host === s || host.endsWith(`.${s}`))) {
      socialLinks.add(`${abs.origin}${abs.pathname}`.replace(/\/$/, ''));
    } else if (abs.origin === origin) {
      abs.hash = '';
      internalLinks.push(abs.href);
    } else {
      externalLinks.push(abs.href);
    }
    const cls = $(el).attr('class') ?? '';
    if (label && (CTA_PATTERN.test(label) || /\b(btn|button|cta)\b/i.test(cls))) ctas.add(label);
  });

  $('button').each((_, el) => {
    const label = $(el).text().trim().slice(0, 80);
    if (label && CTA_PATTERN.test(label)) ctas.add(label);
  });

  const forms = $('form')
    .map((_, el) => ({
      fields: $(el).find('input:not([type=hidden]), textarea, select').length,
      hasEmail: $(el).find('input[type=email], input[name*=email i]').length > 0,
    }))
    .get();

  const bodyTextFull = $('body').text().replace(/\s+/g, ' ').trim();
  const bodyEmails = bodyTextFull.match(EMAIL_RE) ?? [];
  const mailtos = $('a[href^="mailto:"]')
    .map((_, el) => ($(el).attr('href') ?? '').replace('mailto:', '').split('?')[0])
    .get();
  const tels = $('a[href^="tel:"]')
    .map((_, el) => ($(el).attr('href') ?? '').replace('tel:', ''))
    .get();

  return {
    url,
    pageType: classifyPage(url, $),
    title: $('title').first().text().trim(),
    metaDescription: $('meta[name="description"]').attr('content')?.trim() ?? '',
    h1: text('h1').slice(0, 5),
    h2: text('h2').slice(0, 15),
    h3: text('h3').slice(0, 20),
    bodyText: bodyTextFull.slice(0, 4000),
    wordCount: bodyTextFull ? bodyTextFull.split(/\s+/).length : 0,
    internalLinks: [...new Set(internalLinks)].slice(0, 200),
    externalLinks: [...new Set(externalLinks)].slice(0, 50),
    images: $('img')
      .map((_, el) => ({ src: $(el).attr('src') ?? '', alt: ($(el).attr('alt') ?? '').trim() }))
      .get()
      .filter((i) => i.src)
      .slice(0, 60),
    ctas: [...ctas].slice(0, 20),
    forms,
    schemaTypes: collectSchemaTypes($),
    socialLinks: [...socialLinks].slice(0, 15),
    emails: [...new Set([...mailtos, ...bodyEmails])].slice(0, 5),
    phones: [...new Set([...tels, ...(bodyTextFull.slice(0, 6000).match(PHONE_RE) ?? [])])]
      .map((p) => p.trim())
      .filter((p) => p.replace(/\D/g, '').length >= 7)
      .slice(0, 5),
  };
}
