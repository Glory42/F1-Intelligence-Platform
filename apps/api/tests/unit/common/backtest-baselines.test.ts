import { describe, expect, test } from 'bun:test';
import { BACKTEST_BASELINES } from '../../../src/common/backtest-baselines';

describe('backtest baselines', () => {
  test('the committed artifact carries the model version, seasons and drift thresholds', () => {
    expect(BACKTEST_BASELINES.modelVersion).toBe('weighted-v4');
    expect(Object.keys(BACKTEST_BASELINES.seasons)).toEqual([
      '2018', '2019', '2020', '2021', '2022', '2023', '2024', '2025', '2026',
    ]);
    expect(BACKTEST_BASELINES.seasons['2026']).toEqual({ logLoss: 1.0215, brier: 0.4948 });
    expect(BACKTEST_BASELINES.allSeasons).toEqual({ logLoss: 1.2084, brier: 0.5655 });
    expect([BACKTEST_BASELINES.tolerance, BACKTEST_BASELINES.minRaces]).toEqual([0.2, 10]);
  });
});
