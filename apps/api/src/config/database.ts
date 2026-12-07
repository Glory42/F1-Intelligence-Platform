import { neon } from '@neondatabase/serverless';
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import * as schema from '../db/schema';

const dbCache = new Map<string, NeonHttpDatabase<typeof schema>>();

export function createDb(url: string) {
  const cached = dbCache.get(url);
  if (cached) return cached;

  const db = drizzle(neon(url), { schema });
  dbCache.set(url, db);
  return db;
}

export type Db = ReturnType<typeof createDb>;
