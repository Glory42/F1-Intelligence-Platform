import { Hono } from 'hono';
import { readsQuery } from '../../common/query-params';
import { CACHE_REFERENCE } from '../../common/cache';
import { createDb } from '../../config/database';
import { circuits, drivers, historyConstructors, historyDrivers, racePredictions, races, sprintPredictions, teams } from '../../db/schema';
import { SPRINT_FORMATS } from '../../common/constants';
import type { Bindings } from '../../common/types';
import type { SitemapResponse } from '../../common/types/sitemap';

const sitemapModule = new Hono<{ Bindings: Bindings }>();

// One compact read for the crawler's sitemap: every season's URLs, not just the active one.
sitemapModule.get('/', readsQuery([], async (c) => {
  const db = createDb(c.env.DATABASE_URL);
  const [raceRows, driverRows, teamRows, circuitRows, predictionRows, sprintPredictionRows, historyDriverRows, historyConstructorRows] = await Promise.all([
    db.select({ id: races.id, raceDate: races.raceDate, eventFormat: races.eventFormat, status: races.status }).from(races),
    db.select({ id: drivers.id }).from(drivers),
    db.select({ id: teams.id }).from(teams),
    db.select({ circuitKey: circuits.circuitKey }).from(circuits),
    db.selectDistinct({ raceId: racePredictions.raceId }).from(racePredictions),
    db.selectDistinct({ raceId: sprintPredictions.raceId }).from(sprintPredictions),
    db.select({ f1dbId: historyDrivers.f1dbId }).from(historyDrivers),
    db.select({ f1dbId: historyConstructors.f1dbId }).from(historyConstructors),
  ]);
  const data: SitemapResponse = {
    races: raceRows.map(({ eventFormat, ...race }) => ({
      ...race,
      hasSprint: (SPRINT_FORMATS as readonly string[]).includes(eventFormat),
    })),
    drivers: driverRows,
    teams: teamRows,
    circuits: circuitRows,
    predictions: predictionRows,
    sprintPredictions: sprintPredictionRows,
    historyDrivers: historyDriverRows,
    historyConstructors: historyConstructorRows,
  };
  c.header('Cache-Control', CACHE_REFERENCE);
  return c.json({ data, error: null });
}));

export default sitemapModule;
