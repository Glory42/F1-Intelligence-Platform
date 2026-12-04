import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { apiRequest } from '../../support/app/request';
import { getTestDb, truncateAll } from '../../support/db/test-db';
import { createSeason } from '../../support/factories/season.factory';
import { createCircuit } from '../../support/factories/circuit.factory';
import { createRace } from '../../support/factories/race.factory';

describe('cancelled races (integration)', () => {
  const db = getTestDb();
  let raceId: number;

  beforeAll(async () => {
    await truncateAll(db);
    const season = await createSeason(db, { year: 2098 });
    const circuit = await createCircuit(db, { circuitKey: 'cancelled-test-circuit' });
    const race = await createRace(db, season.id, circuit.id, {
      roundNumber: 1,
      name: 'Cancelled Test Grand Prix',
      raceDate: '2098-03-01',
      status: 'cancelled',
    });
    raceId = race.id;
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  it('lists a cancelled race with its status', async () => {
    const res = await apiRequest('/api/races?year=2098');
    const { data } = (await res.json()) as { data: Array<{ id: number; status: string }> };
    expect(data.find((race) => race.id === raceId)?.status).toBe('cancelled');
  });

  it('serves the cancelled race detail with no result rows', async () => {
    const res = await apiRequest(`/api/races/${raceId}`);
    expect(res.status).toBe(200);
    const { data } = (await res.json()) as { data: { race: { status: string }; results: unknown[] } };
    expect(data.race.status).toBe('cancelled');
    expect(data.results).toEqual([]);
  });
});
