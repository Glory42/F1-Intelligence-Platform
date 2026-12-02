import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { neonConfig } from '@neondatabase/serverless';
import { apiRequest } from '../../support/app/request';
import { getTestDb, truncateAll } from '../../support/db/test-db';
import { createSeason } from '../../support/factories/season.factory';
import { createCircuit } from '../../support/factories/circuit.factory';
import { createTeam } from '../../support/factories/team.factory';
import { createDriver } from '../../support/factories/driver.factory';
import { createDriverSeasonStats } from '../../support/factories/driverSeasonStats.factory';
import { createTeamSeasonStats } from '../../support/factories/teamSeasonStats.factory';
import { createRace } from '../../support/factories/race.factory';
import { createLapTelemetry } from '../../support/factories/lapTelemetry.factory';

// Every Neon query is one HTTP POST to the driver's endpoint; count them around each request.
const realFetch = globalThis.fetch;
let queries = 0;
neonConfig.fetchFunction = (input: RequestInfo | URL, init?: RequestInit) => {
  if (String(input).includes('/sql')) queries += 1;
  return realFetch(input, init);
};

async function queriesFor(path: string): Promise<number> {
  queries = 0;
  const res = await apiRequest(path);
  expect(res.status).toBe(200);
  return queries;
}

describe('query counts (integration)', () => {
  const db = getTestDb();
  let raceId: number;

  beforeAll(async () => {
    await truncateAll(db);
    const season = await createSeason(db, { year: 2085 });
    const circuit = await createCircuit(db, { circuitKey: 'query-count-circuit' });
    const team = await createTeam(db, season.id, { teamKey: 'query-team', name: 'Query Racing' });
    const lec = await createDriver(db, season.id, team.id, { driverNumber: 16, code: 'LEC' });
    const pia = await createDriver(db, season.id, team.id, { driverNumber: 81, code: 'PIA' });
    await createDriverSeasonStats(db, season.id, lec.id);
    await createDriverSeasonStats(db, season.id, pia.id);
    await createTeamSeasonStats(db, season.id, team.id);
    const race = await createRace(db, season.id, circuit.id, { status: 'completed' });
    raceId = race.id;
    await createLapTelemetry(db, race.id, lec.id, { lapNumber: 10 });
    await createLapTelemetry(db, race.id, pia.id, { lapNumber: 10 });
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  it('reads a season of drivers in one query, standings in two', async () => {
    expect(await queriesFor('/api/drivers?year=2085')).toBe(1);
    expect(await queriesFor('/api/drivers/standings?year=2085')).toBe(2);
  });

  it('reads a season of teams in one query, standings in two', async () => {
    expect(await queriesFor('/api/teams?year=2085')).toBe(1);
    expect(await queriesFor('/api/teams/standings?year=2085')).toBe(2);
  });

  it('fetches both drivers telemetry laps in one grouped query', async () => {
    // raceRoute's race lookup, then the available-lap list, then both sample sets in one query.
    expect(await queriesFor(`/api/races/${raceId}/telemetry?session=Q&a=LEC&b=PIA`)).toBe(3);
  });
});
