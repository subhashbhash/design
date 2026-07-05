import { notFound } from 'next/navigation';
import { DocShell, Section } from '@/components/doc';
import { getStore } from '@/lib/store';
import { Proposal } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function ProposalPage({ params }: { params: { id: string } }) {
  const store = getStore();
  const [analysis, doc] = await Promise.all([
    store.getAnalysis(params.id),
    store.getOutput(params.id, 'proposal') as Promise<Proposal | null>,
  ]);
  if (!analysis || !doc) notFound();

  return (
    <DocShell
      analysisId={analysis.id}
      badge="Prectar · Proposal Roadmap"
      title="Proposal Roadmap"
      subtitle={`Prepared for ${analysis.domain.replace(/^https?:\/\//, '')} · ${new Date(
        analysis.createdAt,
      ).toLocaleDateString()}`}
    >
      <Section title="Scope of work">
        <ul className="space-y-2">
          {doc.scopeOfWork.map((s) => (
            <li key={s.area} className="rounded-md border border-slate-200 p-3">
              <p className="font-semibold">{s.area}</p>
              <p className="mt-1">{s.description}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Timeline">
        <div className="grid gap-3 sm:grid-cols-3">
          {doc.timeline.map((t) => (
            <div key={t.phase} className="rounded-md border border-slate-200 p-4">
              <p className="font-semibold">{t.phase}</p>
              <p className="text-xs text-slate-500">{t.window}</p>
              <p className="mt-2 text-xs">{t.focus}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Deliverables">
        <ul className="list-disc space-y-1 pl-5">{doc.deliverables.map((d, i) => <li key={i}>{d}</li>)}</ul>
      </Section>

      <Section title="Expected outcomes">
        {doc.expectedOutcomes.map((o) => (
          <div key={o.metric} className="rounded-md border border-slate-200 p-3">
            <p className="font-semibold">{o.metric}</p>
            <p className="mt-1">{o.expectation}</p>
            <p className="mt-1 text-xs italic text-slate-500">Assumption: {o.assumption}</p>
          </div>
        ))}
      </Section>

      <Section title="Suggested package">
        <div className="rounded-md bg-indigo-50 p-4">
          <p className="text-lg font-bold text-indigo-800">{doc.suggestedPackage.name}</p>
          <p className="mt-1">{doc.suggestedPackage.rationale}</p>
        </div>
      </Section>
    </DocShell>
  );
}
