import { Hono } from 'hono';
import { readsQuery } from '../../common/query-params';
import type { Bindings } from '../../common/types';
import { createDb } from '../../config/database';
import { CACHE_REFERENCE } from '../../common/cache';
import { findAllSeasons } from './seasons.service';

const seasonsModule = new Hono<{ Bindings: Bindings }>();

seasonsModule.get('/', readsQuery([], async (c) => {
  const data = await findAllSeasons(createDb(c.env.DATABASE_URL));
  c.header('Cache-Control', CACHE_REFERENCE);
  return c.json({ data, error: null });
}));

export default seasonsModule;
