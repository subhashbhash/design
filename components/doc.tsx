import Link from 'next/link';
import { PrintButton } from './PrintButton';

// Shared shell for the three generated documents: header bar (screen only),
// print-friendly page card, consistent section styling.

export function DocShell({
  analysisId,
  badge,
  title,
  subtitle,
  children,
}: {
  analysisId: string;
  badge: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="no-print mb-6 flex items-center justify-between">
        <Link href={`/analyses/${analysisId}`} className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
          ← Back to analysis
        </Link>
        <PrintButton />
      </div>
      <article className="print-page mx-auto max-w-3xl rounded-lg border border-slate-200 bg-white p-10 shadow-sm">
        <header className="border-b border-slate-200 pb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">{badge}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-slate-500">{subtitle}</p>
        </header>
        {children}
      </article>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-700">{children}</div>
    </section>
  );
}
