import type { AccuracyBucket, PredictionHistoryItem, SeasonAccuracy, SeasonCalibration } from '../../common/types';

// The aggregate only reads these three fields; the shared cases file relies on that.
type DecidedItem = Pick<PredictionHistoryItem, 'raceDate' | 'isSprint' | 'correct'>;

function toBucket(items: DecidedItem[]): AccuracyBucket {
  const decided = items.filter((i) => i.correct !== null);
  const correct = decided.filter((i) => i.correct === true).length;
  return {
    races: decided.length,
    correct,
    accuracyPct: decided.length > 0 ? Math.round((correct / decided.length) * 100) : null,
  };
}

// Year comes from raceDate's 'YYYY-MM-DD' prefix, not Date/getFullYear(), to sidestep
// timezone ambiguity. Splits GP vs sprint so one doesn't skew the other's accuracy.
export function aggregateAccuracyBySeason(
  items: DecidedItem[],
  calibration: Map<number, SeasonCalibration> = new Map(),
): SeasonAccuracy[] {
  const byYear = new Map<number, { gp: DecidedItem[]; sprint: DecidedItem[] }>();

  for (const item of items) {
    const year = Number(item.raceDate.slice(0, 4));
    if (!byYear.has(year)) byYear.set(year, { gp: [], sprint: [] });
    const bucket = byYear.get(year)!;
    (item.isSprint ? bucket.sprint : bucket.gp).push(item);
  }

  return Array.from(byYear.entries())
    .map(([year, { gp, sprint }]) => ({
      year,
      gp: toBucket(gp),
      sprint: toBucket(sprint),
      overall: toBucket([...gp, ...sprint]),
      calibration: calibration.get(year) ?? null,
    }))
    // A season with predictions but no race run yet (overall.races === 0) has nothing to report.
    .filter((season) => season.overall.races > 0)
    .sort((a, b) => b.year - a.year);
}
