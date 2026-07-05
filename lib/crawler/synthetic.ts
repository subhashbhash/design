import { ExtractedPage, PageType } from '../types';

// Deterministic synthetic site generator. Used for:
//  - MOCK_MODE=1 demos (client site is synthesized instead of crawled)
//  - competitor deep-analysis fallback when a competitor site is unreachable
//    (always the case for mock-SERP fabricated domains)
// Quality "knobs" are seeded from the domain hash so different domains get
// believably different scores.

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

interface Knobs {
  contentDepth: number; // 0..3
  seoHygiene: number; // 0..3
  hasSchema: boolean;
  socialCount: number; // 0..5
  trustLevel: number; // 0..3
  ctaStrength: number; // 0..3
  blogPosts: number; // 0..6
}

function knobs(domain: string): Knobs {
  const h = hash(domain);
  return {
    contentDepth: h % 4,
    seoHygiene: (h >> 3) % 4,
    hasSchema: ((h >> 6) & 3) > 0,
    socialCount: (h >> 8) % 6,
    trustLevel: (h >> 11) % 4,
    ctaStrength: (h >> 13) % 4,
    blogPosts: (h >> 15) % 7,
  };
}

function name(domain: string): string {
  const base = domain.replace(/^https?:\/\//, '').replace(/^www\./, '').split('.')[0];
  return base.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const SOCIALS = [
  'https://facebook.com/{n}', 'https://instagram.com/{n}', 'https://linkedin.com/company/{n}',
  'https://youtube.com/@{n}', 'https://x.com/{n}',
];

export function synthesizeSite(
  domain: string,
  context: { industry?: string; services?: string[]; location?: string } = {},
): ExtractedPage[] {
  const k = knobs(domain);
  const n = name(domain);
  const origin = domain.startsWith('http') ? domain : `https://${domain}`;
  const industry = context.industry ?? 'professional services';
  const services = context.services?.length
    ? context.services.slice(0, 4)
    : ['Consulting', 'Implementation', 'Support'];
  const loc = context.location ?? '';
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  const socials = SOCIALS.slice(0, k.socialCount).map((s) => s.replace('{n}', slug(n)));
  const words = (mult: number) => 120 + k.contentDepth * 160 * mult;
  const body = (topic: string, count: number) =>
    `${n} provides ${topic} for clients in the ${industry} space${loc ? ` across ${loc}` : ''}. ` +
    `Our team focuses on measurable outcomes, transparent communication and long-term partnerships. `.repeat(
      Math.max(1, Math.floor(count / 30)),
    );

  const page = (
    path: string,
    pageType: PageType,
    title: string,
    topic: string,
    extra: Partial<ExtractedPage> = {},
  ): ExtractedPage => {
    const wc = words(pageType === 'blog' ? 2 : 1);
    return {
      url: `${origin}${path}`,
      pageType,
      title: k.seoHygiene > 0 ? `${title} | ${n}` : title,
      metaDescription:
        k.seoHygiene > 1 ? `${title} from ${n} — trusted ${industry}${loc ? ` in ${loc}` : ''}.` : '',
      h1: k.seoHygiene > 0 ? [title] : [],
      h2: services.map((s) => s),
      h3: [],
      bodyText: body(topic, wc).slice(0, 4000),
      wordCount: wc,
      internalLinks: services.map((s) => `${origin}/services/${slug(s)}`),
      externalLinks: [],
      images: Array.from({ length: 4 }, (_, i) => ({
        src: `${origin}/img/${i}.jpg`,
        alt: k.seoHygiene > 2 ? `${title} photo ${i + 1}` : '',
      })),
      ctas:
        k.ctaStrength > 0
          ? ['Get a Free Quote', 'Contact Us', ...(k.ctaStrength > 2 ? ['Book a Consultation'] : [])]
          : [],
      forms: pageType === 'contact' || k.ctaStrength > 1 ? [{ fields: 4, hasEmail: true }] : [],
      schemaTypes: k.hasSchema ? ['Organization', ...(k.trustLevel > 1 ? ['LocalBusiness', 'FAQPage'] : [])] : [],
      socialLinks: socials,
      emails: [`hello@${domain.replace(/^https?:\/\//, '').replace(/^www\./, '')}`],
      phones: k.trustLevel > 0 ? ['+1 555 0100'] : [],
      ...extra,
    };
  };

  const pages: ExtractedPage[] = [
    page('/', 'home', `${industry.replace(/\b\w/g, (c) => c.toUpperCase())} That Delivers`, industry, {
      bodyText:
        body(industry, words(1)) +
        (k.trustLevel > 1 ? ' Rated 4.8/5 by our clients. Certified and fully insured. ' : '') +
        (k.trustLevel > 2 ? ' Winner of multiple industry awards. Testimonials from over 200 happy customers. ' : ''),
    }),
    ...services.map((s) => page(`/services/${slug(s)}`, 'service', s, s.toLowerCase())),
    page('/about', 'about', `About ${n}`, `the story of ${n}`),
    page('/contact', 'contact', `Contact ${n}`, 'getting in touch'),
    ...Array.from({ length: k.blogPosts }, (_, i) =>
      page(`/blog/post-${i + 1}`, 'blog', `${industry} insights #${i + 1}`, `${industry} trends`),
    ),
  ];
  return pages;
}
