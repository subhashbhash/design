'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import {
  Analysis,
  BusinessProfile,
  CompetitorCandidate,
  DIMENSIONS,
  DimensionScore,
  Opportunity,
} from '@/lib/types';

interface Detail {
  analysis: Analysis;
  profile: BusinessProfile | null;
  competitors: CompetitorCandidate[];
  scores: DimensionScore[];
  opportunities: Opportunity[];
  outputs: Record<'client_report' | 'playbook' | 'proposal', boolean>;
}

const STAGE_ICON: Record<string, string> = {
  pending: '○',
  running: '◐',
  completed: '●',
  failed: '✕',
};

function scoreColor(n: number) {
  return n >= 70 ? 'text-emerald-600' : n >= 45 ? 'text-amber-600' : 'text-rose-600';
}

export default function AnalysisDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const res = await fetch(`/api/analyses/${id}`, { cache: 'no-store' });
        if (res.status === 404) {
          setNotFound(true);
          return;
        }
        const data: Detail = await res.json();
        if (stop) return;
        setDetail(data);
        if (data.analysis.status === 'pending' || data.analysis.status === 'running') {
          timer = setTimeout(poll, 2000);
        }
      } catch {
        timer = setTimeout(poll, 4000);
      }
    }
    poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [id]);

  if (notFound) return <p className="text-slate-600">Analysis not found.</p>;
  if (!detail) return <p className="text-slate-500">Loading…</p>;

  const { analysis, profile, competitors, scores, opportunities, outputs } = detail;
  const clientScores = scores.filter((s) => s.entity === 'client');
  const deepCompetitors = competitors.filter((c) => c.deepAnalyzed);
  const running = analysis.status === 'pending' || analysis.status === 'running';

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {analysis.domain.replace(/^https?:\/\//, '')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Started {new Date(analysis.createdAt).toLocaleString()}
          </p>
        </div>
        <StatusBadge status={analysis.status} />
      </div>

      {/* Pipeline progress */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Pipeline</h2>
        <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {analysis.stages.map((s) => (
            <li
              key={s.key}
              className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${
                s.status === 'running'
                  ? 'border-amber-300 bg-amber-50'
                  : s.status === 'completed'
                    ? 'border-emerald-200 bg-emerald-50'
                    : s.status === 'failed'
                      ? 'border-rose-300 bg-rose-50'
                      : 'border-slate-200'
              }`}
            >
              <span className="mt-0.5">{STAGE_ICON[s.status]}</span>
              <span>
                <span className="font-medium">{s.label}</span>
                {s.note && <span className="block text-xs text-slate-500">{s.note}</span>}
                {s.error && <span className="block text-xs text-rose-600">{s.error}</span>}
              </span>
            </li>
          ))}
        </ol>
        {analysis.error && (
          <p className="mt-3 text-sm text-rose-600">Analysis failed: {analysis.error}</p>
        )}
        {running && <p className="mt-3 text-xs text-slate-400">Updating automatically…</p>}
      </section>

      {/* Outputs */}
      {analysis.status === 'completed' && (
        <section className="grid gap-4 sm:grid-cols-3">
          {(
            [
              ['client_report', 'Client Growth Report', 'Client-safe diagnosis and roadmap', 'report'],
              ['playbook', 'Internal Playbook', 'Full execution detail — internal only', 'playbook'],
              ['proposal', 'Proposal Roadmap', 'Scope, timeline and package', 'proposal'],
            ] as const
          ).map(([key, title, desc, path]) => (
            <Link
              key={key}
              href={`/analyses/${analysis.id}/${path}`}
              className={`rounded-lg border p-5 transition ${
                outputs[key]
                  ? 'border-indigo-200 bg-white hover:border-indigo-400 hover:shadow-sm'
                  : 'pointer-events-none border-slate-200 bg-slate-50 opacity-60'
              }`}
            >
              <h3 className="font-semibold text-indigo-700">{title}</h3>
              <p className="mt-1 text-sm text-slate-600">{desc}</p>
              <p className="mt-3 text-sm font-medium text-indigo-600">Open →</p>
            </Link>
          ))}
        </section>
      )}

      {/* Business profile */}
      {profile && (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Business profile
          </h2>
          <p className="mt-3 text-sm text-slate-700">{profile.summary}</p>
          <dl className="mt-4 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div><dt className="font-medium text-slate-500">Industry</dt><dd>{profile.industry}</dd></div>
            <div><dt className="font-medium text-slate-500">Model</dt><dd>{profile.model}</dd></div>
            <div><dt className="font-medium text-slate-500">Audience</dt><dd>{profile.audience}</dd></div>
            <div><dt className="font-medium text-slate-500">Locations</dt><dd>{profile.locations.join(', ') || 'Not stated'}</dd></div>
            <div className="sm:col-span-2"><dt className="font-medium text-slate-500">USP</dt><dd>{profile.usp}</dd></div>
            <div className="sm:col-span-3"><dt className="font-medium text-slate-500">Services</dt><dd>{profile.services.join(' · ')}</dd></div>
          </dl>
        </section>
      )}

      {/* Benchmark table */}
      {clientScores.length > 0 && (
        <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Competitive benchmark
          </h2>
          <table className="mt-3 w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2 pr-4">Dimension</th>
                <th className="py-2 pr-4">Client</th>
                {deepCompetitors.map((c) => (
                  <th key={c.domain} className="py-2 pr-4 font-medium">
                    {c.domain}
                    {c.synthetic && <span title="synthetic data" className="ml-1 text-slate-400">*</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {DIMENSIONS.map((d) => {
                const client = clientScores.find((s) => s.dimension === d.key);
                return (
                  <tr key={d.key}>
                    <td className="py-2 pr-4 font-medium">{d.label}</td>
                    <td className={`py-2 pr-4 font-semibold ${scoreColor(client?.score ?? 0)}`}>
                      {client?.score ?? '—'}
                    </td>
                    {deepCompetitors.map((c) => {
                      const s = scores.find((x) => x.entity === c.domain && x.dimension === d.key);
                      return (
                        <td key={c.domain} className={`py-2 pr-4 ${scoreColor(s?.score ?? 0)}`}>
                          {s?.score ?? '—'}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {deepCompetitors.some((c) => c.synthetic) && (
            <p className="mt-2 text-xs text-slate-400">
              * Synthetic benchmark data (mock mode or competitor site unreachable).
            </p>
          )}
        </section>
      )}

      {/* Competitors */}
      {competitors.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Competitors ({competitors.length} ranked, top {deepCompetitors.length} analyzed)
          </h2>
          <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            {competitors.map((c) => (
              <li key={c.domain} className="flex items-center justify-between rounded-md border border-slate-100 px-3 py-2">
                <span>
                  <span className="mr-2 text-slate-400">#{c.rank}</span>
                  <span className="font-medium">{c.name}</span>
                  <span className="ml-2 text-slate-500">{c.domain}</span>
                </span>
                <span className="text-xs text-slate-500">
                  {c.deepAnalyzed ? 'deep' : 'ranked'} · rel {Math.round(c.relevance * 100)}%
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Opportunities */}
      {opportunities.length > 0 && (
        <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Opportunities (prioritized)
          </h2>
          <table className="mt-3 w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2 pr-4">Opportunity</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Impact</th>
                <th className="py-2 pr-3">Effort</th>
                <th className="py-2 pr-3">Confidence</th>
                <th className="py-2 pr-3">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {opportunities.map((o) => (
                <tr key={o.id}>
                  <td className="py-2 pr-4 font-medium">{o.title}</td>
                  <td className="py-2 pr-3 text-slate-500">{o.category.replace('_', ' ')}</td>
                  <td className="py-2 pr-3">{o.impact}/5</td>
                  <td className="py-2 pr-3">{o.effort}/5</td>
                  <td className="py-2 pr-3">{Math.round(o.confidence * 100)}%</td>
                  <td className="py-2 pr-3 font-semibold text-indigo-700">{o.priority.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
