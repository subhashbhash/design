import { DIMENSION_SERVICE_MAP } from '../../catalog';
import {
  BusinessProfile,
  ClientReport,
  DIMENSIONS,
  DimensionKey,
  ExtractedPage,
  Opportunity,
  Playbook,
  Proposal,
} from '../../types';
import type {
  AiProvider,
  DocContext,
  OpportunityInput,
  PlaybookContext,
  ProfileInput,
} from './index';

// Deterministic, heuristic "AI" used when no ANTHROPIC_API_KEY is configured.
// Everything is derived from the actual crawl data so demos look real and
// results are reproducible.

const INDUSTRY_KEYWORDS: [string, string[]][] = [
  ['Legal Services', ['law firm', 'attorney', 'lawyer', 'legal advice', 'litigation']],
  ['Healthcare', ['clinic', 'patient', 'dental', 'medical', 'therapy', 'doctor', 'wellness']],
  ['Real Estate', ['real estate', 'property', 'listing', 'realtor', 'homes for sale']],
  ['Home Services', ['plumbing', 'roofing', 'hvac', 'electrician', 'landscaping', 'cleaning service', 'renovation']],
  ['E-commerce & Retail', ['add to cart', 'free shipping', 'checkout', 'shop now', 'our store']],
  ['Software & SaaS', ['saas', 'platform', 'api', 'integration', 'free trial', 'dashboard', 'software']],
  ['Marketing & Creative', ['marketing agency', 'branding', 'seo services', 'advertising', 'creative agency']],
  ['Finance & Insurance', ['insurance', 'accounting', 'bookkeeping', 'tax', 'financial planning', 'loans']],
  ['Education & Training', ['course', 'training', 'curriculum', 'students', 'certification', 'workshop']],
  ['Hospitality & Food', ['restaurant', 'menu', 'reservation', 'catering', 'hotel', 'cafe']],
  ['Fitness & Sports', ['gym', 'fitness', 'coaching', 'personal trainer', 'yoga', 'membership']],
  ['Manufacturing & Industrial', ['manufacturing', 'industrial', 'supplier', 'wholesale', 'fabrication']],
];

const B2B_HINTS = ['enterprise', 'b2b', 'businesses', 'clients', 'organizations', 'teams', 'roi', 'case study', 'request a demo'];
const B2C_HINTS = ['shop', 'family', 'home', 'you and your', 'book now', 'add to cart', 'near you'];

function allText(pages: ExtractedPage[]): string {
  return pages
    .map((p) => [p.title, p.metaDescription, ...p.h1, ...p.h2, p.bodyText].join(' '))
    .join(' ')
    .toLowerCase();
}

function titleCase(s: string) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

function domainName(domain: string) {
  const host = domain.replace(/^https?:\/\//, '').replace(/^www\./, '');
  return titleCase(host.split('.')[0].replace(/[-_]/g, ' '));
}

const LABEL: Record<DimensionKey, string> = Object.fromEntries(
  DIMENSIONS.map((d) => [d.key, d.label]),
) as Record<DimensionKey, string>;

export class MockAiProvider implements AiProvider {
  name = 'mock';

  async identifyBusinessProfile({ domain, pages }: ProfileInput): Promise<BusinessProfile> {
    const text = allText(pages);
    const name = domainName(domain);

    let industry = 'Professional Services';
    let best = 0;
    for (const [label, words] of INDUSTRY_KEYWORDS) {
      const hits = words.reduce((n, w) => n + (text.includes(w) ? 1 : 0), 0);
      if (hits > best) {
        best = hits;
        industry = label;
      }
    }

    // Services: headings from service-typed pages, else prominent H2s.
    const servicePages = pages.filter((p) => p.pageType === 'service' || p.pageType === 'product');
    const services = [
      ...new Set(
        (servicePages.length ? servicePages : pages)
          .flatMap((p) => (p.pageType === 'home' ? p.h2 : p.h1.length ? p.h1 : [p.title]))
          .map((s) => s.trim())
          .filter((s) => s.length > 3 && s.length < 60),
      ),
    ].slice(0, 6);

    const b2b = B2B_HINTS.reduce((n, w) => n + (text.includes(w) ? 1 : 0), 0);
    const b2c = B2C_HINTS.reduce((n, w) => n + (text.includes(w) ? 1 : 0), 0);
    const model = b2b > b2c * 1.5 ? 'B2B' : b2c > b2b * 1.5 ? 'B2C' : 'B2B2C';

    const locMatch = text.match(
      /(?:based in|located in|serving|proudly serving)\s+([a-z][a-z\s,]{2,40}?)(?:[.!]|\s{2}|$)/,
    );
    const locations = locMatch ? [titleCase(locMatch[1].trim())] : [];

    const home = pages.find((p) => p.pageType === 'home') ?? pages[0];
    const usp = home?.h1[0] || home?.title || `${name} — ${industry}`;

    return {
      industry,
      model,
      services: services.length ? services : [`${industry} services`],
      products: [],
      audience:
        model === 'B2B'
          ? `Businesses and organizations seeking ${industry.toLowerCase()}`
          : `Consumers seeking ${industry.toLowerCase()}`,
      locations,
      usp,
      positioning: `${name} positions itself around "${usp}" within the ${industry.toLowerCase()} market.`,
      summary: `${name} is a ${model} ${industry.toLowerCase()} business${
        locations.length ? ` operating in ${locations.join(', ')}` : ''
      }, offering ${services.slice(0, 3).join(', ') || 'core services'} and related capabilities.`,
    };
  }

  async generateOpportunities({ profile, gaps, services }: OpportunityInput): Promise<Opportunity[]> {
    const templates: Record<DimensionKey, { title: string; summary: string; steps: string[] }> = {
      seo: {
        title: 'Close the search visibility gap',
        summary: `Competitors are more visible in search for ${profile.industry.toLowerCase()} queries. Improving search fundamentals will grow qualified inbound traffic without added ad spend.`,
        steps: [
          'Rewrite page titles and meta descriptions for every indexed page using target keyword mapping',
          'Fix heading hierarchy (exactly one H1 per page, keyword-informed H2s)',
          'Build internal links from high-authority pages to service pages',
          'Submit XML sitemap and fix crawl errors in Search Console',
        ],
      },
      content: {
        title: 'Build a content engine competitors can’t match',
        summary: 'The site has thinner content coverage than competitors, limiting both search rankings and buyer trust. Deeper content compounds into a durable traffic asset.',
        steps: [
          'Create a keyword-to-page content map from the suggested keyword list',
          'Publish 2 cornerstone guides (1,800+ words) targeting head terms',
          'Expand thin service pages to 600+ words with FAQs and proof points',
          'Set a 2-posts-per-month editorial cadence with briefs from the playbook',
        ],
      },
      social: {
        title: 'Activate an owned social presence',
        summary: 'Competitors maintain visible, active social profiles that reinforce credibility at the moment prospects research providers. A consistent presence protects brand searches and referral trust.',
        steps: [
          'Claim/complete profiles on the 2 platforms where the audience actually is',
          'Link profiles from the site footer and add schema sameAs entries',
          'Run the 30-day social content calendar from the playbook',
          'Repurpose each blog post into 3 platform-native posts',
        ],
      },
      brand: {
        title: 'Sharpen positioning and differentiation',
        summary: 'Messaging does not clearly answer “why choose us over alternatives,” which weakens every downstream channel. Clear positioning lifts conversion on all traffic.',
        steps: [
          'Run a positioning workshop: audience, alternative, differentiated value',
          'Rewrite the homepage hero: outcome-led H1, proof-backed subhead',
          'Add a differentiation section (“Why us”) with 3 concrete proof points',
          'Align all page titles and meta descriptions to the new message',
        ],
      },
      trust: {
        title: 'Strengthen trust and proof signals',
        summary: 'Prospects see fewer trust signals (reviews, credentials, guarantees) than on competitor sites, creating drop-off at the decision stage.',
        steps: [
          'Collect 10 fresh customer reviews via a post-service email sequence',
          'Add testimonial blocks with names/photos to top landing pages',
          'Publish case studies or before/after proof for flagship services',
          'Add certifications, associations and guarantee badges near CTAs',
        ],
      },
      conversion: {
        title: 'Turn existing traffic into more enquiries',
        summary: 'The site under-converts relative to its traffic: calls to action and capture points are weaker than competitors’. Conversion fixes are the fastest path to measurable ROI.',
        steps: [
          'Add a primary CTA above the fold on every commercial page',
          'Shorten forms to 3–4 fields and add click-to-call on mobile',
          'Add a persistent header CTA and exit-intent lead magnet',
          'Instrument analytics goals for every form and call action',
        ],
      },
      ai_readiness: {
        title: 'Become the answer in AI search',
        summary: 'AI assistants increasingly answer buying questions directly. Structured, question-oriented content determines who gets cited — early movers capture this channel cheaply.',
        steps: [
          'Add Organization, Service and FAQ schema across the site',
          'Publish FAQ sections answering the top 10 buyer questions verbatim',
          'Ensure key facts (locations, pricing model, services) appear in crawlable text',
          'Create comparison/“best of” content AI engines can cite',
        ],
      },
      website_quality: {
        title: 'Modernize the website foundation',
        summary: 'Site structure and page quality trail competitors, which suppresses both rankings and credibility. A stronger foundation raises the ceiling for every other initiative.',
        steps: [
          'Fix pages with missing titles/descriptions and broken heading structure',
          'Add descriptive alt text to all meaningful images',
          'Consolidate orphaned pages into a clear navigation hierarchy',
          'Audit mobile rendering and performance for the top 10 pages',
        ],
      },
    };

    const validServiceIds = new Set(services.map((s) => s.id));

    return gaps.map((gap, i) => {
      const t = templates[gap.dimension];
      const deficit = gap.topCompetitorScore - gap.clientScore; // may be negative
      const impact = Math.max(2, Math.min(5, Math.round(deficit / 12) + 2));
      const effort =
        gap.dimension === 'seo' || gap.dimension === 'conversion' || gap.dimension === 'trust'
          ? 2
          : gap.dimension === 'website_quality' || gap.dimension === 'brand'
            ? 4
            : 3;
      const confidence = Math.round((0.9 - i * 0.05) * 100) / 100;
      const priority = Math.round(((impact * confidence) / effort) * 100) / 100;
      const category: Opportunity['category'] =
        effort <= 2 ? 'quick_win' : impact >= 4 ? 'strategic' : 'foundational';

      return {
        id: `opp-${gap.dimension}-${i}`,
        title: t.title,
        dimension: gap.dimension,
        category,
        impact,
        effort,
        confidence,
        priority,
        serviceIds: (DIMENSION_SERVICE_MAP[gap.dimension] ?? []).filter((id) => validServiceIds.has(id)),
        clientSummary: `${t.summary} (Current position: ${gap.clientScore}/100 vs. top competitor ${gap.topCompetitorScore}/100 on ${LABEL[gap.dimension]}.)`,
        internalSteps: t.steps,
      };
    });
  }

  async generateClientReport(ctx: DocContext): Promise<ClientReport> {
    const name = domainName(ctx.domain);
    const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
    const clientAvg = avg(ctx.clientScores.map((s) => s.score));
    const compAvg = avg(ctx.competitorScores.map((s) => s.score));
    const topOpps = [...ctx.opportunities].sort((a, b) => b.priority - a.priority);

    const bestDim = (domain: string) => {
      const scores = ctx.competitorScores.filter((s) => s.entity === domain);
      const best = [...scores].sort((a, b) => b.score - a.score)[0];
      return best ? LABEL[best.dimension].toLowerCase() : 'overall presence';
    };

    const serviceById = new Map(ctx.services.map((s) => [s.id, s]));
    const recommendedIds = [...new Set(topOpps.flatMap((o) => o.serviceIds))].slice(0, 4);

    return {
      type: 'client_report',
      executiveSummary:
        `${name} operates in ${ctx.profile.industry.toLowerCase()} with a clear offering: ${ctx.profile.summary} ` +
        `Our analysis benchmarked the website against ${ctx.competitors.filter((c) => c.deepAnalyzed).length} leading competitors across eight growth dimensions. ` +
        `${name} scores ${clientAvg}/100 overall versus a competitor average of ${compAvg}/100. ` +
        `We identified ${topOpps.length} growth opportunities; the highest-priority moves are ${topOpps
          .slice(0, 2)
          .map((o) => `"${o.title.toLowerCase()}"`)
          .join(' and ')}. Executed over the next 90 days, these close the most valuable gaps between ${name} and the competitors currently capturing demand in this market.`,
      currentState: {
        narrative:
          `The website presents ${ctx.profile.usp ? `"${ctx.profile.usp}"` : 'its core offer'} to ${ctx.profile.audience.toLowerCase()}. ` +
          `Strengths and weaknesses are uneven across dimensions: the scores below show where ${name} already competes well and where competitors have a structural edge.`,
        scores: ctx.clientScores.map((s) => ({ dimension: LABEL[s.dimension], score: s.score })),
      },
      competitorSnapshot: {
        narrative: `We validated and ranked the top competitors for ${ctx.profile.industry.toLowerCase()}${
          ctx.profile.locations.length ? ` in ${ctx.profile.locations.join(', ')}` : ''
        }, then analyzed the strongest ${ctx.competitors.filter((c) => c.deepAnalyzed).length} in depth.`,
        competitors: ctx.competitors
          .filter((c) => c.deepAnalyzed)
          .map((c) => ({ name: c.name, domain: c.domain, standsOutFor: bestDim(c.domain) })),
      },
      keyGaps: topOpps.slice(0, 5).map((o) => ({
        title: o.title,
        businessImpact: o.clientSummary,
      })),
      opportunities: topOpps.map((o) => ({
        title: o.title,
        whyItMatters: o.clientSummary,
        expectedImpact:
          o.impact >= 4
            ? 'High — direct effect on qualified enquiries and revenue'
            : o.impact === 3
              ? 'Medium — compounding effect on visibility and conversion'
              : 'Supporting — strengthens the foundation other initiatives build on',
      })),
      roadmap90: [
        {
          phase: 'Phase 1 — Quick wins',
          window: 'Days 1–30',
          themes: topOpps.filter((o) => o.category === 'quick_win').map((o) => o.title),
        },
        {
          phase: 'Phase 2 — Strategic builds',
          window: 'Days 31–60',
          themes: topOpps.filter((o) => o.category === 'strategic').map((o) => o.title),
        },
        {
          phase: 'Phase 3 — Foundation & momentum',
          window: 'Days 61–90',
          themes: topOpps.filter((o) => o.category === 'foundational').map((o) => o.title),
        },
      ].map((p) => (p.themes.length ? p : { ...p, themes: ['Consolidate and measure earlier phases'] })),
      recommendedServices: recommendedIds
        .map((id) => serviceById.get(id))
        .filter((s): s is NonNullable<typeof s> => !!s)
        .map((s) => ({
          name: s.name,
          rationale: `Directly addresses the ${topOpps.find((o) => o.serviceIds.includes(s.id))?.title.toLowerCase() ?? 'identified'} opportunity.`,
        })),
    };
  }

  async generatePlaybook(ctx: PlaybookContext): Promise<Playbook> {
    const opps = [...ctx.opportunities].sort((a, b) => b.priority - a.priority);
    const kw = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    const loc = ctx.profile.locations[0] ?? '';

    const pageFixes = ctx.clientPages
      .flatMap((p) => {
        const fixes: { url: string; issue: string; fix: string }[] = [];
        if (!p.title) fixes.push({ url: p.url, issue: 'Missing <title>', fix: 'Write a 50–60 char keyword-led title' });
        if (!p.metaDescription)
          fixes.push({ url: p.url, issue: 'Missing meta description', fix: 'Write a 140–160 char description with a CTA' });
        if (p.h1.length !== 1)
          fixes.push({
            url: p.url,
            issue: p.h1.length === 0 ? 'No H1' : `${p.h1.length} H1 tags`,
            fix: 'Use exactly one descriptive, keyword-informed H1',
          });
        if (p.wordCount < 250 && p.pageType !== 'contact')
          fixes.push({ url: p.url, issue: `Thin content (${p.wordCount} words)`, fix: 'Expand to 400+ words with FAQs and proof' });
        const missingAlt = p.images.filter((i) => !i.alt).length;
        if (missingAlt > 0)
          fixes.push({ url: p.url, issue: `${missingAlt} images missing alt text`, fix: 'Add descriptive alt text to each image' });
        if (p.ctas.length === 0 && ['home', 'service', 'product'].includes(p.pageType))
          fixes.push({ url: p.url, issue: 'No visible CTA', fix: 'Add a primary above-the-fold CTA' });
        return fixes;
      })
      .slice(0, 40);

    const suggestedKeywords = [
      ...new Set(
        ctx.profile.services.flatMap((s) => {
          const base = kw(s);
          return [
            base,
            loc ? `${base} ${kw(loc)}` : `${base} near me`,
            `best ${base}`,
            `${base} cost`,
          ];
        }),
      ),
    ].slice(0, 20);

    const existingServicePages = new Set(
      ctx.clientPages.filter((p) => p.pageType === 'service').map((p) => kw(p.title)),
    );
    const suggestedPages = [
      ...ctx.profile.services
        .filter((s) => ![...existingServicePages].some((t) => t.includes(kw(s).slice(0, 20))))
        .slice(0, 4)
        .map((s) => ({ title: s, purpose: `Dedicated landing page targeting "${kw(s)}" queries` })),
      { title: `FAQ — ${ctx.profile.industry}`, purpose: 'Answer top buyer questions; feeds FAQ schema and AI-search visibility' },
      { title: 'Case studies / results', purpose: 'Proof content for the trust gap; linked from every service page' },
    ];

    return {
      type: 'playbook',
      pageFixes,
      seoTasks: opps.filter((o) => o.dimension === 'seo' || o.dimension === 'website_quality').flatMap((o) => o.internalSteps),
      contentRecommendations: opps.filter((o) => o.dimension === 'content' || o.dimension === 'ai_readiness').flatMap((o) => o.internalSteps),
      technicalTasks: [
        'Verify sitemap.xml and robots.txt are present and correct',
        'Add Organization + Service schema sitewide; FAQ schema on question pages',
        'Set up analytics conversion goals (forms, calls, key CTAs)',
        'Check Core Web Vitals for the top 10 pages and log fixes',
      ],
      competitorInsights: ctx.competitors
        .filter((c) => c.deepAnalyzed)
        .map((c) => {
          const best = [...ctx.competitorScores.filter((s) => s.entity === c.domain)].sort(
            (a, b) => b.score - a.score,
          )[0];
          return {
            competitor: `${c.name} (${c.domain})`,
            insight: best
              ? `Strongest on ${LABEL[best.dimension]} (${best.score}/100) — study and out-execute their approach there.`
              : 'Ranked competitor; monitor positioning.',
          };
        }),
      suggestedKeywords,
      suggestedPages,
      socialContentIdeas: [
        `Before/after proof posts for ${ctx.profile.services[0] ?? 'the flagship service'}`,
        'Weekly “question we got asked” post reusing FAQ content',
        'Behind-the-scenes/team content to humanize the brand',
        'Client testimonial graphics (quote + name + outcome)',
        'Short video walkthrough answering the #1 buyer objection',
      ],
      executionChecklist: opps.flatMap((o) =>
        o.internalSteps.map((task) => ({
          task,
          owner: o.serviceIds[0] ?? 'strategy',
          phase: o.category === 'quick_win' ? 'Days 1–30' : o.category === 'strategic' ? 'Days 31–60' : 'Days 61–90',
        })),
      ),
    };
  }

  async generateProposal(ctx: DocContext): Promise<Proposal> {
    const opps = [...ctx.opportunities].sort((a, b) => b.priority - a.priority);
    const serviceIds = [...new Set(opps.flatMap((o) => o.serviceIds))];
    const serviceById = new Map(ctx.services.map((s) => [s.id, s]));

    const pkg =
      ctx.packages.find((p) =>
        serviceIds.length <= 2 ? p.id === 'starter' : serviceIds.length <= 4 ? p.id === 'growth' : p.id === 'scale',
      ) ?? ctx.packages[0];

    return {
      type: 'proposal',
      scopeOfWork: serviceIds.map((id) => {
        const s = serviceById.get(id);
        const opp = opps.find((o) => o.serviceIds.includes(id));
        return {
          area: s?.name ?? id,
          description: `${s?.description ?? ''}${opp ? ` — focused on: ${opp.title.toLowerCase()}.` : ''}`,
        };
      }),
      timeline: [
        { phase: 'Phase 1 — Diagnose & quick wins', window: 'Weeks 1–4', focus: 'Baseline setup, highest-priority fixes, measurement in place' },
        { phase: 'Phase 2 — Build', window: 'Weeks 5–8', focus: 'Strategic initiatives: content, positioning and conversion improvements' },
        { phase: 'Phase 3 — Compound', window: 'Weeks 9–12', focus: 'Foundation work, iteration on data, momentum reporting' },
      ],
      deliverables: [
        'Growth audit and benchmark report (this document’s underlying analysis)',
        ...serviceIds.slice(0, 5).map((id) => `${serviceById.get(id)?.name ?? id}: monthly execution and reporting`),
        '90-day results review with next-quarter roadmap',
      ],
      expectedOutcomes: [
        {
          metric: 'Qualified organic traffic',
          expectation: 'Upward trend visible by day 60–90',
          assumption: 'Assumes recommendations are implemented on schedule and no algorithm volatility',
        },
        {
          metric: 'Enquiry/lead conversion rate',
          expectation: 'Measurable lift after conversion fixes ship',
          assumption: 'Assumes baseline analytics goals are in place in weeks 1–2',
        },
        {
          metric: 'Competitive benchmark scores',
          expectation: 'Close the largest dimension gaps identified in this analysis',
          assumption: 'Assumes competitor activity remains at current levels',
        },
      ],
      suggestedPackage: {
        id: pkg.id,
        name: pkg.name,
        rationale: `${serviceIds.length} service areas are implicated by the analysis; the ${pkg.name} package covers them with a single retainer. ${pkg.idealFor}.`,
      },
    };
  }
}
