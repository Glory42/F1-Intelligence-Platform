import type { ForecastScore, SeasonAccuracy } from '@/types';

// scripts/backtest.py walk-forward scores for weighted-v4, per season (190 GPs, 2018–2026).
// A future season without its own row is measured against the all-season fit.
export const DRIFT_BASELINES: Record<number, ForecastScore> = {
  2018: { logLoss: 1.4565, brier: 0.6643 },
  2019: { logLoss: 1.3348, brier: 0.7206 },
  2020: { logLoss: 1.4442, brier: 0.587 },
  2021: { logLoss: 1.388, brier: 0.5713 },
  2022: { logLoss: 1.1773, brier: 0.6085 },
  2023: { logLoss: 0.4618, brier: 0.2028 },
  2024: { logLoss: 1.5676, brier: 0.6889 },
  2025: { logLoss: 1.0349, brier: 0.5424 },
  2026: { logLoss: 1.0215, brier: 0.4948 },
};
export const DRIFT_ALL_SEASONS: ForecastScore = { logLoss: 1.2084, brier: 0.5655 };
// 20% worse than the season's own backtest score. Below this, season-to-season noise dominates.
export const DRIFT_TOLERANCE = 0.2;
// The first few races of a season are too noisy to call drift either way.
export const DRIFT_MIN_RACES = 10;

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

export function assessCalibrationDrift(season: SeasonAccuracy): CalibrationDrift {
  const baseline = DRIFT_BASELINES[season.year] ?? DRIFT_ALL_SEASONS;
  const calibration = season.calibration;
  const races = calibration?.races ?? 0;
  const base = {
    year: season.year,
    races,
    tolerance: DRIFT_TOLERANCE,
    minRaces: DRIFT_MIN_RACES,
    baseline,
  };
  if (!calibration || races < DRIFT_MIN_RACES) {
    return { ...base, level: 'insufficient', observed: calibration?.model ?? null, metrics: [] };
  }
  const metrics = METRICS.map(({ key, label }) => {
    const observed = calibration.model[key];
    const excess = observed / baseline[key] - 1;
    return { key, label, observed, baseline: baseline[key], excess, breached: excess > DRIFT_TOLERANCE };
  });
  return {
    ...base,
    level: metrics.some((m) => m.breached) ? 'warning' : 'ok',
    observed: calibration.model,
    metrics,
  };
}
