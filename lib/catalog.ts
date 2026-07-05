import { Package, Service } from './types';

// Seed catalog — mirrors supabase/migrations/0001_init.sql. Used directly by the
// in-memory store and as a fallback when Supabase has no rows yet.

export const SERVICES: Service[] = [
  { id: 'seo', name: 'SEO', description: 'Technical, on-page and local search optimization', category: 'organic' },
  { id: 'content', name: 'Content Marketing', description: 'Editorial strategy, blog and landing-page content', category: 'organic' },
  { id: 'webdev', name: 'Web Design & Development', description: 'Site rebuilds, performance and UX engineering', category: 'build' },
  { id: 'paid', name: 'Paid Advertising', description: 'Search and social paid acquisition', category: 'paid' },
  { id: 'social', name: 'Social Media Management', description: 'Organic social presence and community', category: 'organic' },
  { id: 'branding', name: 'Branding & Positioning', description: 'Messaging, differentiation and identity', category: 'brand' },
  { id: 'cro', name: 'Conversion Rate Optimization', description: 'Funnel analysis, testing and conversion UX', category: 'build' },
  { id: 'ai-search', name: 'AI Search Optimization', description: 'Visibility in AI assistants and answer engines', category: 'organic' },
];

export const PACKAGES: Package[] = [
  {
    id: 'starter',
    name: 'Starter',
    description: 'Growth audit plus highest-priority quick wins',
    serviceIds: ['seo', 'cro'],
    idealFor: 'Businesses validating agency fit or with focused gaps',
  },
  {
    id: 'growth',
    name: 'Growth',
    description: 'Ongoing SEO, content and conversion retainer',
    serviceIds: ['seo', 'content', 'cro'],
    idealFor: 'Businesses ready to compound organic growth',
  },
  {
    id: 'scale',
    name: 'Scale',
    description: 'Full-funnel: organic, paid, social and AI-search',
    serviceIds: ['seo', 'content', 'paid', 'social', 'ai-search', 'branding'],
    idealFor: 'Businesses investing across every channel',
  },
];

export const DIMENSION_SERVICE_MAP: Record<string, string[]> = {
  website_quality: ['webdev'],
  seo: ['seo'],
  content: ['content'],
  social: ['social'],
  brand: ['branding'],
  trust: ['branding', 'webdev'],
  conversion: ['cro'],
  ai_readiness: ['ai-search', 'seo'],
};
