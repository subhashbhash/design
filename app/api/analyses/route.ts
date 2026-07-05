import { NextRequest, NextResponse } from 'next/server';
import { validateUrl } from '@/lib/crawler/validate';
import { newAnalysis, runPipeline } from '@/lib/pipeline/run';
import { getStore } from '@/lib/store';

export const runtime = 'nodejs';

export async function GET() {
  const analyses = await getStore().listAnalyses();
  return NextResponse.json({ analyses });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const url = typeof body.url === 'string' ? body.url : '';

  let domain: string;
  try {
    domain = await validateUrl(url);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Invalid URL' }, { status: 400 });
  }

  const analysis = newAnalysis(domain);
  await getStore().createAnalysis(analysis);

  // Fire-and-forget: the UI polls for stage progress.
  runPipeline(analysis.id).catch((e) => console.error('[pipeline] fatal:', e));

  return NextResponse.json({ analysis }, { status: 201 });
}
