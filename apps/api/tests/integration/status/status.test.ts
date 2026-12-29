import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { apiRequest } from '../../support/app/request';
import { getTestDb, truncateAll } from '../../support/db/test-db';
import { createSeason } from '../../support/factories/season.factory';
import { createCircuit } from '../../support/factories/circuit.factory';
import { createTeam } from '../../support/factories/team.factory';
import { createDriver } from '../../support/factories/driver.factory';
import { createRace } from '../../support/factories/race.factory';
import { createRaceResult } from '../../support/factories/raceResult.factory';
import { createQualifyingResult } from '../../support/factories/qualifying.factory';
import { createRacePrediction } from '../../support/factories/prediction.factory';
import { CACHE_REFERENCE } from '../../../src/common/cache';

describe('status (integration)', () => {
  const db = getTestDb();
  let lastRaceId: number;

  beforeAll(async () => {
    await truncateAll(db);
    const season = await createSeason(db, { year: 2098 });
    const circuit = await createCircuit(db, { circuitKey: 'status-circuit', name: 'Status Circuit' });
    const team = await createTeam(db, season.id, { teamKey: 'status-team', name: 'Status Team' });
    const driver = await createDriver(db, season.id, team.id, { code: 'STS', firstName: 'Status', lastName: 'Driver' });

    const roundOne = await createRace(db, season.id, circuit.id, {
      roundNumber: 1, name: 'Status Grand Prix One', raceDate: '2098-03-01', status: 'completed',
    });
    const roundTwo = await createRace(db, season.id, circuit.id, {
      roundNumber: 2, name: 'Status Grand Prix Two', raceDate: '2098-03-08', status: 'completed',
    });
    await createRace(db, season.id, circuit.id, {
      roundNumber: 3, name: 'Status Grand Prix Three', raceDate: '2098-03-15', status: 'scheduled',
    });
    lastRaceId = roundTwo.id;

    await createRaceResult(db, roundOne.id, driver.id);
    await createQualifyingResult(db, roundOne.id, driver.id);
    await createRacePrediction(db, roundOne.id, driver.id);
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  it('reports coverage, freshness and the last completed race', async () => {
    const res = await apiRequest('/api/status');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe(CACHE_REFERENCE);

    const { data } = (await res.json()) as {
      data: {
        generatedAt: string;
        standingsUpdatedAt: string | null;
        lastRace: { id: number; name: string } | null;
        seasons: Array<Record<string, number | string | null>>;
      };
    };

    expect(data.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(data.standingsUpdatedAt).toBeNull();
    expect(data.lastRace).toMatchObject({ id: lastRaceId, name: 'Status Grand Prix Two' });

    const season = data.seasons.find((s) => s.year === 2098)!;
    expect(season).toMatchObject({
      races: 3,
      completed: 2,
      withResults: 1,
      withQualifying: 1,
      withPredictions: 1,
      resultsMissing: 1,
      qualifyingMissing: 1,
      predictionsMissing: 1,
      accuracyComputedAt: null,
    });
  });
});
