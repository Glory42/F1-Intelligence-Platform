import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { apiRequest } from '../../support/app/request';
import { getTestDb, truncateAll } from '../../support/db/test-db';
import { createSeason } from '../../support/factories/season.factory';
import { createCircuit } from '../../support/factories/circuit.factory';
import { createTeam } from '../../support/factories/team.factory';
import { createDriver } from '../../support/factories/driver.factory';
import { createDriverSeasonStats } from '../../support/factories/driverSeasonStats.factory';
import { createRace } from '../../support/factories/race.factory';
import { createRaceResult } from '../../support/factories/raceResult.factory';

interface HomeBody {
  data: {
    year: number;
    seasons: Array<{ year: number }>;
    races: Array<{ id: number; status: string }>;
    nextRace: { id: number } | null;
    lastRace: { id: number } | null;
    drivers: Array<{ driver: { code: string }; stats: { wins: number } | null }>;
    teams: unknown[];
    detail: { race: { id: number }; results: Array<{ driver: { code: string } }> } | null;
    recap: { winner: { code: string } | null } | null;
    prediction: unknown | null;
    titleOdds: unknown | null;
  };
}

describe('home dashboard (integration)', () => {
  const db = getTestDb();
  let lastId: number;
  let nextId: number;
  let cancelledId: number;

  beforeAll(async () => {
    await truncateAll(db);
    const season = await createSeason(db, { year: 2094 });
    const circuit = await createCircuit(db, { circuitKey: 'home-circuit' });
    const team = await createTeam(db, season.id, { teamKey: 'home-team', name: 'Home Racing' });
    const lec = await createDriver(db, season.id, team.id, { driverNumber: 16, code: 'LEC' });
    const pia = await createDriver(db, season.id, team.id, { driverNumber: 81, code: 'PIA' });

    const last = await createRace(db, season.id, circuit.id, {
      roundNumber: 1, name: 'Home Grand Prix', raceDate: '2094-03-01', status: 'completed',
    });
    lastId = last.id;
    await createRaceResult(db, last.id, pia.id, { finishPosition: 1 });
    await createRaceResult(db, last.id, lec.id, { finishPosition: 2 });

    // A cancelled round is resolved: the dashboard must not offer it as the next Race.
    const cancelled = await createRace(db, season.id, circuit.id, {
      roundNumber: 0, name: 'Cancelled Grand Prix', raceDate: '2094-02-01', status: 'cancelled',
    });
    cancelledId = cancelled.id;

    const next = await createRace(db, season.id, circuit.id, {
      roundNumber: 2, name: 'Next Grand Prix', raceDate: '2094-04-01', status: 'scheduled',
    });
    nextId = next.id;

    await createDriverSeasonStats(db, season.id, pia.id, { wins: 1, championshipPosition: 1 });
    await createDriverSeasonStats(db, season.id, lec.id, { wins: 0, championshipPosition: 2 });

    // A season with no completed race must not become the dashboard's year.
    await createSeason(db, { year: 2093 });
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  it('answers the whole dashboard in one call, for the season that has results', async () => {
    const res = await apiRequest('/api/home');
    const { data } = (await res.json()) as HomeBody;

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('public, max-age=');
    expect(data.year).toBe(2094);
    expect(data.seasons.map((s) => s.year)).toEqual([2094, 2093]);
    expect(data.races.map((r) => r.id)).toEqual([cancelledId, lastId, nextId]);
  });

  it('marks the last completed and next scheduled race', async () => {
    const res = await apiRequest('/api/home');
    const { data } = (await res.json()) as HomeBody;

    expect([data.lastRace?.id, data.nextRace?.id]).toEqual([lastId, nextId]);
    expect(data.detail?.race.id).toBe(lastId);
    expect(data.detail?.results.map((r) => r.driver.code)).toEqual(['PIA', 'LEC']);
    expect(data.recap?.winner?.code).toBe('PIA');
  });

  it('carries the standings the dashboard charts', async () => {
    const res = await apiRequest('/api/home');
    const { data } = (await res.json()) as HomeBody;

    expect(data.drivers.map((d) => [d.driver.code, d.stats?.wins])).toEqual([['PIA', 1], ['LEC', 0]]);
    expect(data.teams).toHaveLength(1);
  });
});
