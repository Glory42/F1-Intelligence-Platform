import type { Context } from 'hono';
import type { Bindings } from '../../common/types';
import { readsQuery } from '../../common/query-params';
import { createDb } from '../../config/database';
import { HistoryProfileService } from './history-profile.service';
import { CACHE_NOT_FOUND } from '../../common/cache';

const service = new HistoryProfileService();
const CACHE_HISTORY = 'public, max-age=86400';

function validId(c: Context<{ Bindings: Bindings }>): string | null {
  const id = c.req.param('f1dbId') ?? '';
  return id && id.length <= 100 ? id : null;
}

export const HistoryProfileController = {
  getDriver: readsQuery([], async (c: Context<{ Bindings: Bindings }>) => {
    const f1dbId = validId(c);
    if (!f1dbId) return c.json({ data: null, error: { code: 'INVALID_ID', message: 'f1dbId is required' } }, 400);
    const data = await service.findDriverProfile(createDb(c.env.DATABASE_URL), f1dbId);
    if (!data) {
      c.header('Cache-Control', CACHE_NOT_FOUND);
      return c.json({ data: null, error: { code: 'NOT_FOUND', message: `No driver ${f1dbId}` } }, 404);
    }
    c.header('Cache-Control', CACHE_HISTORY);
    return c.json({ data, error: null });
  }),

  getConstructor: readsQuery([], async (c: Context<{ Bindings: Bindings }>) => {
    const f1dbId = validId(c);
    if (!f1dbId) return c.json({ data: null, error: { code: 'INVALID_ID', message: 'f1dbId is required' } }, 400);
    const data = await service.findConstructorProfile(createDb(c.env.DATABASE_URL), f1dbId);
    if (!data) {
      c.header('Cache-Control', CACHE_NOT_FOUND);
      return c.json({ data: null, error: { code: 'NOT_FOUND', message: `No constructor ${f1dbId}` } }, 404);
    }
    c.header('Cache-Control', CACHE_HISTORY);
    return c.json({ data, error: null });
  }),
};
