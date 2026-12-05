import payload from './backtest-baselines.json';
import type { BacktestBaseline } from './types';

// Written by data-engine/scripts/backtest.py --publish; served with model info so the Scorecard's
// drift monitor never carries a hand-copied baseline.
export const BACKTEST_BASELINES: BacktestBaseline = payload;
