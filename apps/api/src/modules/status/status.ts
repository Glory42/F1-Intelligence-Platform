import { Hono } from 'hono';
import type { Bindings } from '../../common/types';
import { createDb } from '../../config/database';
import { CACHE_REFERENCE } from '../../common/cache';
import { readsQuery } from '../../common/query-params';
import { findStatus } from './status.service';

const statusModule = new Hono<{ Bindings: Bindings }>();

statusModule.get('/', readsQuery([], async (c) => {
  const data = await findStatus(createDb(c.env.DATABASE_URL));
  c.header('Cache-Control', CACHE_REFERENCE);
  return c.json({ data, error: null });
}));

export default statusModule;
