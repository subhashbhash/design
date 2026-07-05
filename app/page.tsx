import Link from 'next/link';
import { getStore } from '@/lib/store';
import { StatusBadge } from '@/components/StatusBadge';

export const dynamic = 'force-dynamic';

export default async function AnalysesPage() {
  const analyses = await getStore().listAnalyses();

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Analyses</h1>
      </div>

      {analyses.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-slate-600">No analyses yet.</p>
          <Link
            href="/analyses/new"
            className="mt-4 inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Run your first analysis
          </Link>
          <p className="mt-4 text-xs text-slate-400">
            Tip: set <code>MOCK_MODE=1</code> to demo with a fully synthetic site — no network or API keys needed.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Domain</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analyses.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">{a.domain.replace(/^https?:\/\//, '')}</td>
                  <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                  <td className="px-4 py-3 text-slate-500">
                    {a.status === 'running'
                      ? a.stages.find((s) => s.key === a.currentStage)?.label ?? a.currentStage
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{new Date(a.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/analyses/${a.id}`} className="font-medium text-indigo-600 hover:text-indigo-800">
                      Open →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
