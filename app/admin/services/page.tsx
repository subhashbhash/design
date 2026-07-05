import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function ServicesAdminPage() {
  const store = getStore();
  const [services, packages] = await Promise.all([store.getServices(), store.getPackages()]);
  const byId = new Map(services.map((s) => [s.id, s.name]));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Service catalog</h1>
        <p className="mt-1 text-sm text-slate-500">
          Opportunities are mapped to these services; proposals suggest one of the packages.
          Edit rows in the Supabase <code>services</code> / <code>packages</code> tables (in-app
          editing is a later milestone).
        </p>
      </div>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Service</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {services.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 font-medium">{s.name}</td>
                <td className="px-4 py-3 text-slate-500">{s.category}</td>
                <td className="px-4 py-3 text-slate-600">{s.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {packages.map((p) => (
          <div key={p.id} className="rounded-lg border border-slate-200 bg-white p-5">
            <h3 className="text-lg font-bold text-indigo-700">{p.name}</h3>
            <p className="mt-1 text-sm text-slate-600">{p.description}</p>
            <p className="mt-3 text-xs font-medium uppercase tracking-wide text-slate-400">Includes</p>
            <ul className="mt-1 list-disc pl-5 text-sm text-slate-700">
              {p.serviceIds.map((id) => (
                <li key={id}>{byId.get(id) ?? id}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-slate-500">{p.idealFor}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
