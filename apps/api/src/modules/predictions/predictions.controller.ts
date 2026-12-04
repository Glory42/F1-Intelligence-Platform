import type { Context } from 'hono';
import type { Bindings } from '../../common/types';
import { readsQuery } from '../../common/query-params';
import { createDb } from '../../config/database';
import { PredictionsService } from './predictions.service';
import { TitleOddsService } from './title-odds.service';
import { PreQualiService } from './pre-quali.service';
import { raceRoute, seasonRoute } from '../../common/route';
import { CACHE_NOT_FOUND, CACHE_REFERENCE, cacheControlForActive, cacheControlForStatus } from '../../common/cache';
import { GP } from '../../common/session-kind';
import { findPrediction, findUpcomingPrediction } from '../../common/session-reads';

const service = new PredictionsService();
const titleOdds = new TitleOddsService();
const preQuali = new PreQualiService();

export const PredictionsController = {
  getUpcoming: readsQuery([], async (c: Context<{ Bindings: Bindings }>) => {
    const data = await findUpcomingPrediction(createDb(c.env.DATABASE_URL), GP);
    if (!data) {
      c.header('Cache-Control', CACHE_NOT_FOUND);
      return c.json({ data: null, error: { code: 'NOT_FOUND', message: 'No upcoming prediction available' } }, 404);
    }
    c.header('Cache-Control', cacheControlForStatus(data.race.status));
    return c.json({ data, error: null });
  }),

  getUpcomingPreQuali: readsQuery([], async (c: Context<{ Bindings: Bindings }>) => {
    const data = await preQuali.findUpcoming(createDb(c.env.DATABASE_URL));
    if (!data) {
      c.header('Cache-Control', CACHE_NOT_FOUND);
      return c.json({ data: null, error: { code: 'NOT_FOUND', message: 'No forecast before qualifying' } }, 404);
    }
    c.header('Cache-Control', cacheControlForActive());
    return c.json({ data, error: null });
  }),

  getTitleOdds: seasonRoute({
    load: ({ db, year }) => titleOdds.findTitleOdds(db, year),
    missing: (year) => `No title odds for ${year}`,
  }),

  getByRaceId: raceRoute({
    param: 'raceId',
    load: ({ db, race, circuit }) => findPrediction(db, GP, race, circuit),
    missing: (raceId) => `No prediction for race ${raceId}`,
  }),

  getHistory: seasonRoute({
    load: ({ db, year }) => service.findHistory(db, year),
  }),

  getAccuracyBreakdowns: seasonRoute({
    load: ({ db, year }) => service.findAccuracyBreakdowns(db, year),
  }),

  getAccuracy: readsQuery([], async (c: Context<{ Bindings: Bindings }>) => {
    const data = await service.findAccuracyBySeason(createDb(c.env.DATABASE_URL));
    // Response spans every season, and the most recent one is almost always still in
    // progress: cache short rather than trying to reason about which years are final.
    c.header('Cache-Control', cacheControlForActive());
    return c.json({ data, error: null });
  }),

  getIntelStandings: seasonRoute({
    load: ({ db, year }) => service.findIntelStandings(db, year),
  }),

  getModelInfo: readsQuery([], async (c: Context<{ Bindings: Bindings }>) => {
    const data = await service.getModelInfo(createDb(c.env.DATABASE_URL));
    c.header('Cache-Control', CACHE_REFERENCE);
    return c.json({ data, error: null });
  }),
};
