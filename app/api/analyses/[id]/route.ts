import { NextResponse } from 'next/server';
import { getStore } from '@/lib/store';

export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const store = getStore();
  const analysis = await store.getAnalysis(params.id);
  if (!analysis) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const [profile, competitors, scores, opportunities, report, playbook, proposal] =
    await Promise.all([
      store.getProfile(params.id),
      store.getCompetitors(params.id),
      store.getScores(params.id),
      store.getOpportunities(params.id),
      store.getOutput(params.id, 'client_report'),
      store.getOutput(params.id, 'playbook'),
      store.getOutput(params.id, 'proposal'),
    ]);

  return NextResponse.json({
    analysis,
    profile,
    competitors,
    scores,
    opportunities,
    outputs: {
      client_report: !!report,
      playbook: !!playbook,
      proposal: !!proposal,
    },
  });
}
