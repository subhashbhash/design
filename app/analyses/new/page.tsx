'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function NewAnalysisPage() {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/analyses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong');
      router.push(`/analyses/${data.analysis.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold tracking-tight">New analysis</h1>
      <p className="mt-2 text-sm text-slate-600">
        Enter a client website. We will crawl it, profile the business, benchmark it against
        competitors and generate the client report, internal playbook and proposal.
      </p>

      <form onSubmit={submit} className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <label htmlFor="url" className="block text-sm font-medium text-slate-700">
          Client website URL
        </label>
        <input
          id="url"
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://client-domain.com"
          className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          autoFocus
        />
        {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
        <button
          type="submit"
          disabled={busy || !url.trim()}
          className="mt-4 w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {busy ? 'Starting analysis…' : 'Start analysis'}
        </button>
      </form>
    </div>
  );
}
