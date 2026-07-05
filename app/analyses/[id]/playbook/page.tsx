import { notFound } from 'next/navigation';
import { DocShell, Section } from '@/components/doc';
import { getStore } from '@/lib/store';
import { Playbook } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function PlaybookPage({ params }: { params: { id: string } }) {
  const store = getStore();
  const [analysis, doc] = await Promise.all([
    store.getAnalysis(params.id),
    store.getOutput(params.id, 'playbook') as Promise<Playbook | null>,
  ]);
  if (!analysis || !doc) notFound();

  return (
    <DocShell
      analysisId={analysis.id}
      badge="Internal · Do not share with client"
      title="Execution Playbook"
      subtitle={`${analysis.domain.replace(/^https?:\/\//, '')} · ${new Date(analysis.createdAt).toLocaleDateString()}`}
    >
      <Section title="Page-level fixes">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-xs">
            <thead className="text-left uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-1.5 pr-3">Page</th>
                <th className="py-1.5 pr-3">Issue</th>
                <th className="py-1.5">Fix</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {doc.pageFixes.map((f, i) => (
                <tr key={i}>
                  <td className="max-w-[200px] truncate py-1.5 pr-3 text-slate-500">{f.url}</td>
                  <td className="py-1.5 pr-3 font-medium">{f.issue}</td>
                  <td className="py-1.5">{f.fix}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="SEO tasks">
        <ul className="list-disc space-y-1 pl-5">{doc.seoTasks.map((t, i) => <li key={i}>{t}</li>)}</ul>
      </Section>

      <Section title="Content recommendations">
        <ul className="list-disc space-y-1 pl-5">
          {doc.contentRecommendations.map((t, i) => <li key={i}>{t}</li>)}
        </ul>
      </Section>

      <Section title="Technical tasks">
        <ul className="list-disc space-y-1 pl-5">{doc.technicalTasks.map((t, i) => <li key={i}>{t}</li>)}</ul>
      </Section>

      <Section title="Competitor insights">
        <ul className="space-y-2">
          {doc.competitorInsights.map((c, i) => (
            <li key={i} className="rounded-md border border-slate-200 p-3">
              <span className="font-semibold">{c.competitor}:</span> {c.insight}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Suggested keywords">
        <div className="flex flex-wrap gap-2">
          {doc.suggestedKeywords.map((k) => (
            <span key={k} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium">{k}</span>
          ))}
        </div>
      </Section>

      <Section title="Suggested pages">
        <ul className="space-y-2">
          {doc.suggestedPages.map((p) => (
            <li key={p.title}>
              <span className="font-semibold">{p.title}</span>
              <span className="ml-2 text-slate-500">{p.purpose}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Social content ideas">
        <ul className="list-disc space-y-1 pl-5">
          {doc.socialContentIdeas.map((t, i) => <li key={i}>{t}</li>)}
        </ul>
      </Section>

      <Section title="Execution checklist">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-xs">
            <thead className="text-left uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-1.5 pr-3">Task</th>
                <th className="py-1.5 pr-3">Owner</th>
                <th className="py-1.5">Phase</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {doc.executionChecklist.map((t, i) => (
                <tr key={i}>
                  <td className="py-1.5 pr-3">{t.task}</td>
                  <td className="py-1.5 pr-3 text-slate-500">{t.owner}</td>
                  <td className="py-1.5 text-slate-500">{t.phase}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </DocShell>
  );
}
