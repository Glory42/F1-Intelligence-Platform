import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { apiRequest } from '../../support/app/request';
import { getTestDb, truncateAll } from '../../support/db/test-db';
import { createSeason } from '../../support/factories/season.factory';
import { createPredictionAccuracy } from '../../support/factories/predictionAccuracy.factory';
import type { SeasonAccuracy } from '../../../src/common/types';

function season(year: number, races: number, correct: number): SeasonAccuracy {
  const bucket = { races, correct, accuracyPct: races > 0 ? Math.round((correct / races) * 100) : null };
  return { year, gp: bucket, sprint: { races: 0, correct: 0, accuracyPct: null }, overall: bucket, calibration: null };
}

describe('precomputed accuracy (integration)', () => {
  const db = getTestDb();

  beforeAll(async () => {
    await truncateAll(db);
    const older = await createSeason(db, { year: 2090 });
    const newer = await createSeason(db, { year: 2091 });
    await createPredictionAccuracy(db, older.id, season(2090, 4, 1));
    await createPredictionAccuracy(db, newer.id, season(2091, 3, 2));
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  it('serves the stored season rows newest first, without rescoring the raw tables', async () => {
    const res = await apiRequest('/api/predictions/accuracy');
    const { data } = (await res.json()) as { data: SeasonAccuracy[] };

    expect(res.status).toBe(200);
    expect(data).toEqual([season(2091, 3, 2), season(2090, 4, 1)]);
  });
});
