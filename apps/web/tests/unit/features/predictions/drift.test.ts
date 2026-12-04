import { describe, expect, it } from 'vitest';
import {
  assessCalibrationDrift,
  DRIFT_ALL_SEASONS,
  DRIFT_BASELINES,
  DRIFT_MIN_RACES,
  DRIFT_TOLERANCE,
} from '@/features/predictions/drift';
import type { ForecastScore, SeasonAccuracy } from '@/types';

function season(year: number, races: number, model: ForecastScore): SeasonAccuracy {
  const bucket = { races, correct: 0, accuracyPct: null };
  return {
    year,
    gp: bucket,
    sprint: { races: 0, correct: 0, accuracyPct: null },
    overall: bucket,
    calibration: {
      races, poleWinRate: 0, bins: [],
      model, pole: model, uniform: model,
    },
  };
}

describe('assessCalibrationDrift', () => {
  it('stays quiet when live scoring is within the season baseline tolerance', () => {
    const drift = assessCalibrationDrift(season(2025, 24, { brier: 0.55, logLoss: 1.05 }));

    expect(drift.level).toBe('ok');
    expect(drift.baseline).toEqual(DRIFT_BASELINES[2025]);
    expect(drift.metrics.every((m) => !m.breached)).toBe(true);
  });

  it('warns when a metric is more than the tolerance worse than the backtest', () => {
    const drift = assessCalibrationDrift(season(2024, 24, { brier: 0.70, logLoss: 2.0 }));

    expect(drift.level).toBe('warning');
    expect(drift.metrics.find((m) => m.key === 'logLoss')).toMatchObject({
      baseline: DRIFT_BASELINES[2024].logLoss,
      breached: true,
    });
    expect(drift.metrics.find((m) => m.key === 'brier')?.breached).toBe(false);
  });

  it('does not call drift before the minimum sample', () => {
    const drift = assessCalibrationDrift(season(2025, DRIFT_MIN_RACES - 1, { brier: 0.9, logLoss: 3 }));

    expect(drift.level).toBe('insufficient');
    expect(drift.metrics).toEqual([]);
  });

  it('uses the all-season baseline for a season without its own backtest row', () => {
    const drift = assessCalibrationDrift(season(2030, 24, { brier: 0.56, logLoss: 1.21 }));

    expect(drift.baseline).toEqual(DRIFT_ALL_SEASONS);
    expect(drift.level).toBe('ok');
    expect(drift.tolerance).toBe(DRIFT_TOLERANCE);
  });
});
