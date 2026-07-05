import type { Gap } from '../providers/ai';
import { DIMENSIONS, DimensionKey, DimensionScore } from '../types';

// Turn client-vs-competitor dimension scores into a ranked gap list — the
// input the AI opportunity generator works from.
export function computeGaps(
  clientScores: DimensionScore[],
  competitorScores: DimensionScore[],
): Gap[] {
  const labels = new Map(DIMENSIONS.map((d) => [d.key, d.label]));
  const gaps: Gap[] = [];

  for (const cs of clientScores) {
    const rivals = competitorScores.filter((s) => s.dimension === cs.dimension);
    const top = rivals.length ? Math.max(...rivals.map((r) => r.score)) : 0;
    const behindCompetitors = top - cs.score >= 8;
    const weakAbsolute = cs.score < 55;
    if (!behindCompetitors && !weakAbsolute) continue;

    const worstFindings = cs.findings
      .filter((f) => f.severity !== 'good')
      .map((f) => f.detail)
      .slice(0, 3);

    gaps.push({
      dimension: cs.dimension as DimensionKey,
      label: labels.get(cs.dimension) ?? cs.dimension,
      detail: worstFindings.join(' ') || 'Underperforms the competitive benchmark.',
      clientScore: cs.score,
      topCompetitorScore: top,
    });
  }

  // Biggest deficits first; cap so reports stay focused.
  return gaps
    .sort((a, b) => b.topCompetitorScore - b.clientScore - (a.topCompetitorScore - a.clientScore))
    .slice(0, 6);
}
