import { notFound } from 'next/navigation';
import { DocShell, Section } from '@/components/doc';
import { getStore } from '@/lib/store';
import { ClientReport } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function ReportPage({ params }: { params: { id: string } }) {
  const store = getStore();
  const [analysis, doc] = await Promise.all([
    store.getAnalysis(params.id),
    store.getOutput(params.id, 'client_report') as Promise<ClientReport | null>,
  ]);
  if (!analysis || !doc) notFound();

  return (
    <DocShell
      analysisId={analysis.id}
      badge="Prectar · Growth Opportunity Report"
      title={`Growth Opportunity Report`}
      subtitle={`Prepared for ${analysis.domain.replace(/^https?:\/\//, '')} · ${new Date(
        analysis.createdAt,
      ).toLocaleDateString()}`}
    >
      <Section title="Executive summary">
        <p>{doc.executiveSummary}</p>
      </Section>

      <Section title="Current state">
        <p>{doc.currentState.narrative}</p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {doc.currentState.scores.map((s) => (
            <div key={s.dimension} className="rounded-md border border-slate-200 p-3 text-center">
              <p className="text-2xl font-bold text-indigo-700">{s.score}</p>
              <p className="mt-1 text-xs text-slate-500">{s.dimension}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Competitor snapshot">
        <p>{doc.competitorSnapshot.narrative}</p>
        <ul className="list-disc space-y-1 pl-5">
          {doc.competitorSnapshot.competitors.map((c) => (
            <li key={c.domain}>
              <span className="font-medium">{c.name}</span> ({c.domain}) — strongest on {c.standsOutFor}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Key gaps">
        {doc.keyGaps.map((g) => (
          <div key={g.title} className="rounded-md border-l-4 border-amber-400 bg-amber-50 p-3">
            <p className="font-semibold">{g.title}</p>
            <p className="mt-1">{g.businessImpact}</p>
          </div>
        ))}
      </Section>

      <Section title="Growth opportunities">
        {doc.opportunities.map((o) => (
          <div key={o.title} className="rounded-md border border-slate-200 p-4">
            <p className="font-semibold">{o.title}</p>
            <p className="mt-1">{o.whyItMatters}</p>
            <p className="mt-2 text-xs font-medium uppercase tracking-wide text-indigo-600">
              Expected impact: {o.expectedImpact}
            </p>
          </div>
        ))}
      </Section>

      <Section title="90-day roadmap">
        <div className="grid gap-3 sm:grid-cols-3">
          {doc.roadmap90.map((p) => (
            <div key={p.phase} className="rounded-md border border-slate-200 p-4">
              <p className="font-semibold">{p.phase}</p>
              <p className="text-xs text-slate-500">{p.window}</p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs">
                {p.themes.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Recommended Prectar services">
        <ul className="space-y-2">
          {doc.recommendedServices.map((s) => (
            <li key={s.name} className="rounded-md bg-indigo-50 p-3">
              <span className="font-semibold text-indigo-800">{s.name}</span>
              <span className="ml-2 text-slate-600">{s.rationale}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-slate-400">
          Implementation specifics for each recommendation are scoped in your Prectar engagement.
        </p>
      </Section>
    </DocShell>
  );
}
