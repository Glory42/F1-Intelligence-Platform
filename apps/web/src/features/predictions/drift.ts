import type { BacktestBaseline, ForecastScore, SeasonAccuracy } from '@/types';

export type DriftLevel = 'ok' | 'warning' | 'insufficient';

export type DriftMetric = {
  key: keyof ForecastScore;
  label: string;
  observed: number;
  baseline: number;
  excess: number;
  breached: boolean;
};

export type CalibrationDrift = {
  year: number;
  level: DriftLevel;
  races: number;
  tolerance: number;
  minRaces: number;
  baseline: ForecastScore;
  observed: ForecastScore | null;
  metrics: DriftMetric[];
};

const METRICS: Array<{ key: keyof ForecastScore; label: string }> = [
  { key: 'brier', label: 'Brier' },
  { key: 'logLoss', label: 'log loss' },
];

// The baseline and its tolerance arrive with model info from the committed backtest artifact;
// nothing here is hand-copied from scripts/backtest.py.
export function assessCalibrationDrift(season: SeasonAccuracy, backtest: BacktestBaseline): CalibrationDrift {
  const baseline = backtest.seasons[String(season.year)] ?? backtest.allSeasons;
  const calibration = season.calibration;
  const races = calibration?.races ?? 0;
  const base = {
    year: season.year,
    races,
    tolerance: backtest.tolerance,
    minRaces: backtest.minRaces,
    baseline,
  };
  if (!calibration || races < backtest.minRaces) {
    return { ...base, level: 'insufficient', observed: calibration?.model ?? null, metrics: [] };
  }
  const metrics = METRICS.map(({ key, label }) => {
    const observed = calibration.model[key];
    const excess = observed / baseline[key] - 1;
    return { key, label, observed, baseline: baseline[key], excess, breached: excess > backtest.tolerance };
  });
  return {
    ...base,
    level: metrics.some((m) => m.breached) ? 'warning' : 'ok',
    observed: calibration.model,
    metrics,
  };
}
