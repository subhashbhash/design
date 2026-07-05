import { DimensionScore, ExtractedPage, Finding } from '../types';

// Heuristic dimension scorers. Each scorer is independent so a heuristic can
// later be replaced by a real data source (Semrush, social APIs, GBP…)
// without touching the rest of the pipeline.

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const pct = (n: number, d: number) => (d === 0 ? 0 : n / d);

type Scorer = (pages: ExtractedPage[]) => { score: number; findings: Finding[] };

const scoreSeo: Scorer = (pages) => {
  const findings: Finding[] = [];
  const withTitle = pct(pages.filter((p) => p.title.length > 0).length, pages.length);
  const withMeta = pct(pages.filter((p) => p.metaDescription.length > 0).length, pages.length);
  const oneH1 = pct(pages.filter((p) => p.h1.length === 1).length, pages.length);
  const goodTitleLen = pct(pages.filter((p) => p.title.length >= 30 && p.title.length <= 65).length, pages.length);

  findings.push({
    label: 'Page titles',
    severity: withTitle > 0.95 ? 'good' : withTitle > 0.7 ? 'warn' : 'bad',
    detail: `${Math.round(withTitle * 100)}% of pages have a <title>; ${Math.round(goodTitleLen * 100)}% are well-sized (30–65 chars).`,
  });
  findings.push({
    label: 'Meta descriptions',
    severity: withMeta > 0.8 ? 'good' : withMeta > 0.4 ? 'warn' : 'bad',
    detail: `${Math.round(withMeta * 100)}% of pages have a meta description.`,
  });
  findings.push({
    label: 'Heading structure',
    severity: oneH1 > 0.8 ? 'good' : oneH1 > 0.5 ? 'warn' : 'bad',
    detail: `${Math.round(oneH1 * 100)}% of pages have exactly one H1.`,
  });
  return { score: clamp(withTitle * 25 + withMeta * 30 + oneH1 * 25 + goodTitleLen * 20), findings };
};

const scoreContent: Scorer = (pages) => {
  const findings: Finding[] = [];
  const blog = pages.filter((p) => p.pageType === 'blog');
  const avgWords = pages.reduce((a, p) => a + p.wordCount, 0) / Math.max(1, pages.length);
  const thin = pages.filter((p) => p.wordCount < 200 && p.pageType !== 'contact').length;
  const servicePages = pages.filter((p) => p.pageType === 'service' || p.pageType === 'product').length;

  findings.push({
    label: 'Blog / editorial content',
    severity: blog.length >= 5 ? 'good' : blog.length >= 1 ? 'warn' : 'bad',
    detail: blog.length ? `${blog.length} blog/content pages found.` : 'No blog or content section found.',
  });
  findings.push({
    label: 'Content depth',
    severity: avgWords > 500 ? 'good' : avgWords > 250 ? 'warn' : 'bad',
    detail: `Average ${Math.round(avgWords)} words/page; ${thin} thin pages (<200 words).`,
  });
  findings.push({
    label: 'Service/product coverage',
    severity: servicePages >= 3 ? 'good' : servicePages >= 1 ? 'warn' : 'bad',
    detail: `${servicePages} dedicated service/product pages.`,
  });
  return {
    score: clamp(Math.min(30, blog.length * 6) + Math.min(40, (avgWords / 600) * 40) + Math.min(30, servicePages * 8)),
    findings,
  };
};

const scoreWebsiteQuality: Scorer = (pages) => {
  const findings: Finding[] = [];
  const altCoverage = pct(
    pages.flatMap((p) => p.images).filter((i) => i.alt).length,
    pages.flatMap((p) => p.images).length || 1,
  );
  const avgInternal = pages.reduce((a, p) => a + p.internalLinks.length, 0) / Math.max(1, pages.length);
  const size = pages.length;

  findings.push({
    label: 'Image accessibility',
    severity: altCoverage > 0.8 ? 'good' : altCoverage > 0.4 ? 'warn' : 'bad',
    detail: `${Math.round(altCoverage * 100)}% of images have alt text.`,
  });
  findings.push({
    label: 'Internal linking',
    severity: avgInternal > 15 ? 'good' : avgInternal > 6 ? 'warn' : 'bad',
    detail: `Average ${Math.round(avgInternal)} internal links per page.`,
  });
  findings.push({
    label: 'Site footprint',
    severity: size >= 15 ? 'good' : size >= 6 ? 'warn' : 'bad',
    detail: `${size} crawlable pages discovered.`,
  });
  return {
    score: clamp(altCoverage * 35 + Math.min(35, (avgInternal / 20) * 35) + Math.min(30, size * 2)),
    findings,
  };
};

const scoreSocial: Scorer = (pages) => {
  const findings: Finding[] = [];
  const profiles = new Set(pages.flatMap((p) => p.socialLinks));
  const platforms = new Set(
    [...profiles].map((u) => new URL(u).hostname.replace(/^www\./, '').split('.')[0]),
  );
  findings.push({
    label: 'Linked social profiles',
    severity: platforms.size >= 3 ? 'good' : platforms.size >= 1 ? 'warn' : 'bad',
    detail: platforms.size
      ? `Profiles linked: ${[...platforms].join(', ')}.`
      : 'No social profiles linked from the website.',
  });
  return { score: clamp(platforms.size * 22), findings };
};

const scoreBrand: Scorer = (pages) => {
  const findings: Finding[] = [];
  const home = pages.find((p) => p.pageType === 'home') ?? pages[0];
  const hasHero = !!home?.h1.length;
  const uniqueTitles = new Set(pages.map((p) => p.title)).size;
  const titleDupes = pages.length - uniqueTitles;
  const hasAbout = pages.some((p) => p.pageType === 'about');

  findings.push({
    label: 'Homepage value proposition',
    severity: hasHero && (home?.h1[0]?.length ?? 0) > 15 ? 'good' : hasHero ? 'warn' : 'bad',
    detail: hasHero ? `Homepage leads with: "${home!.h1[0]}".` : 'Homepage has no clear H1 value proposition.',
  });
  findings.push({
    label: 'Messaging consistency',
    severity: titleDupes === 0 ? 'good' : titleDupes < 3 ? 'warn' : 'bad',
    detail: titleDupes ? `${titleDupes} pages share duplicate titles.` : 'Every page has a distinct title.',
  });
  findings.push({
    label: 'Brand story',
    severity: hasAbout ? 'good' : 'warn',
    detail: hasAbout ? 'About/company page present.' : 'No about/company page found.',
  });
  return { score: clamp((hasHero ? 40 : 10) + (hasAbout ? 25 : 5) + Math.max(0, 35 - titleDupes * 8)), findings };
};

const TRUST_WORDS = /\b(testimonial|review|rated|certified|award|guarantee|insured|accredited|trusted by|case stud|years of experience|5-star|stars)\b/i;

const scoreTrust: Scorer = (pages) => {
  const findings: Finding[] = [];
  const text = pages.map((p) => p.bodyText).join(' ');
  const trustMentions = (text.match(new RegExp(TRUST_WORDS.source, 'gi')) ?? []).length;
  const hasContact = pages.some((p) => p.emails.length || p.phones.length);
  const schema = new Set(pages.flatMap((p) => p.schemaTypes));
  const trustSchema = ['LocalBusiness', 'Organization', 'AggregateRating', 'Review'].filter((t) => schema.has(t));

  findings.push({
    label: 'Social proof',
    severity: trustMentions >= 5 ? 'good' : trustMentions >= 1 ? 'warn' : 'bad',
    detail: `${trustMentions} trust-signal mentions (reviews, awards, guarantees…) across the site.`,
  });
  findings.push({
    label: 'Contact transparency',
    severity: hasContact ? 'good' : 'bad',
    detail: hasContact ? 'Email/phone published on the site.' : 'No visible email or phone number.',
  });
  findings.push({
    label: 'Structured trust data',
    severity: trustSchema.length >= 2 ? 'good' : trustSchema.length === 1 ? 'warn' : 'bad',
    detail: trustSchema.length ? `Schema present: ${trustSchema.join(', ')}.` : 'No organization/review schema.',
  });
  return { score: clamp(Math.min(45, trustMentions * 7) + (hasContact ? 30 : 0) + trustSchema.length * 12), findings };
};

const scoreConversion: Scorer = (pages) => {
  const findings: Finding[] = [];
  const commercial = pages.filter((p) => ['home', 'service', 'product'].includes(p.pageType));
  const withCta = pct(commercial.filter((p) => p.ctas.length > 0).length, commercial.length || 1);
  const forms = pages.reduce((a, p) => a + p.forms.length, 0);
  const shortForms = pages.flatMap((p) => p.forms).filter((f) => f.fields > 0 && f.fields <= 5).length;

  findings.push({
    label: 'Calls to action',
    severity: withCta > 0.8 ? 'good' : withCta > 0.4 ? 'warn' : 'bad',
    detail: `${Math.round(withCta * 100)}% of commercial pages have a visible CTA.`,
  });
  findings.push({
    label: 'Lead capture',
    severity: forms >= 2 ? 'good' : forms === 1 ? 'warn' : 'bad',
    detail: `${forms} forms found${forms ? `; ${shortForms} are low-friction (≤5 fields)` : ''}.`,
  });
  return { score: clamp(withCta * 55 + Math.min(30, forms * 12) + Math.min(15, shortForms * 7)), findings };
};

const scoreAiReadiness: Scorer = (pages) => {
  const findings: Finding[] = [];
  const schema = new Set(pages.flatMap((p) => p.schemaTypes));
  const hasFaq = schema.has('FAQPage') || pages.some((p) => [...p.h2, ...p.h3].some((h) => h.trim().endsWith('?')));
  const questionHeadings = pages.flatMap((p) => [...p.h2, ...p.h3]).filter((h) => h.trim().endsWith('?')).length;
  const orgSchema = schema.has('Organization') || schema.has('LocalBusiness');

  findings.push({
    label: 'Structured data',
    severity: schema.size >= 3 ? 'good' : schema.size >= 1 ? 'warn' : 'bad',
    detail: schema.size ? `Schema types: ${[...schema].slice(0, 6).join(', ')}.` : 'No schema.org markup found.',
  });
  findings.push({
    label: 'Question-oriented content',
    severity: hasFaq ? 'good' : 'bad',
    detail: hasFaq
      ? `${questionHeadings} question-style headings${schema.has('FAQPage') ? ' + FAQ schema' : ''} — citable by AI engines.`
      : 'No FAQ content or question-style headings for AI answers to cite.',
  });
  findings.push({
    label: 'Entity clarity',
    severity: orgSchema ? 'good' : 'warn',
    detail: orgSchema ? 'Organization identity is machine-readable.' : 'Business entity not declared in structured data.',
  });
  return {
    score: clamp(Math.min(35, schema.size * 10) + (hasFaq ? 30 : 0) + Math.min(15, questionHeadings * 3) + (orgSchema ? 20 : 0)),
    findings,
  };
};

const SCORERS: Record<DimensionScore['dimension'], Scorer> = {
  website_quality: scoreWebsiteQuality,
  seo: scoreSeo,
  content: scoreContent,
  social: scoreSocial,
  brand: scoreBrand,
  trust: scoreTrust,
  conversion: scoreConversion,
  ai_readiness: scoreAiReadiness,
};

export function scoreEntity(entity: string, pages: ExtractedPage[]): DimensionScore[] {
  if (!pages.length) return [];
  return (Object.keys(SCORERS) as DimensionScore['dimension'][]).map((dimension) => {
    const { score, findings } = SCORERS[dimension](pages);
    return { entity, dimension, score, findings };
  });
}
