import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'bun:test';
import { aggregateAccuracyBySeason } from '../../../../src/modules/predictions/accuracy.helpers';
import { calibrationBySeason } from '../../../../src/modules/predictions/calibration.helpers';

// The ETL scores these cases in Python (data-engine/tests/test_prediction_accuracy.py): both
// implementations must agree, so the API can serve what the job wrote.
const cases = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../../../../../docs/accuracy-cases.json', import.meta.url).href), 'utf8'),
) as {
  history: Array<{ raceDate: string; isSprint: boolean; correct: boolean | null }>;
  calibration: {
    probabilities: Array<{ raceId: number; year: number; driverId: number; winProbability: number }>;
    winners: Array<{ raceId: number; driverId: number }>;
    poles: Array<{ raceId: number; driverId: number }>;
  };
  expected: { seasons: unknown; calibration: Record<string, unknown> };
};

describe('shared accuracy cases', () => {
  const calibration = calibrationBySeason(
    cases.calibration.probabilities,
    cases.calibration.winners,
    cases.calibration.poles,
  );

  test('the API scores the cases the ETL is pinned to', () => {
    expect(Object.fromEntries(calibration)).toEqual(cases.expected.calibration as never);
    expect(aggregateAccuracyBySeason(cases.history, calibration)).toEqual(cases.expected.seasons as never);
  });
});
