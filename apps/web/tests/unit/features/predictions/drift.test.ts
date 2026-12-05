import { describe, expect, it } from 'vitest';
import { assessCalibrationDrift } from '@/features/predictions/drift';
import type { BacktestBaseline, ForecastScore, SeasonAccuracy } from '@/types';

const BACKTEST: BacktestBaseline = {
  modelVersion: 'weighted-v4',
  seasons: {
    2024: { logLoss: 1.5676, brier: 0.6889 },
    2025: { logLoss: 1.0349, brier: 0.5424 },
  },
  allSeasons: { logLoss: 1.2084, brier: 0.5655 },
  tolerance: 0.2,
  minRaces: 10,
};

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
    const drift = assessCalibrationDrift(season(2025, 24, { brier: 0.55, logLoss: 1.05 }), BACKTEST);

    expect(drift.level).toBe('ok');
    expect(drift.baseline).toEqual(BACKTEST.seasons[2025]);
    expect(drift.metrics.every((m) => !m.breached)).toBe(true);
  });

  it('warns when a metric is more than the tolerance worse than the backtest', () => {
    const drift = assessCalibrationDrift(season(2024, 24, { brier: 0.70, logLoss: 2.0 }), BACKTEST);

    expect(drift.level).toBe('warning');
    expect(drift.metrics.find((m) => m.key === 'logLoss')).toMatchObject({
      baseline: BACKTEST.seasons[2024].logLoss,
      breached: true,
    });
    expect(drift.metrics.find((m) => m.key === 'brier')?.breached).toBe(false);
  });

  it('does not call drift before the minimum sample', () => {
    const drift = assessCalibrationDrift(season(2025, BACKTEST.minRaces - 1, { brier: 0.9, logLoss: 3 }), BACKTEST);

    expect(drift.level).toBe('insufficient');
    expect(drift.metrics).toEqual([]);
  });

  it('uses the all-season baseline for a season without its own backtest row', () => {
    const drift = assessCalibrationDrift(season(2030, 24, { brier: 0.56, logLoss: 1.21 }), BACKTEST);

    expect(drift.baseline).toEqual(BACKTEST.allSeasons);
    expect(drift.level).toBe('ok');
    expect(drift.tolerance).toBe(BACKTEST.tolerance);
  });
});
