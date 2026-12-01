import { desc, count, eq, sql } from 'drizzle-orm';
import type { Db } from '../../config/database';
import { seasons, races } from '../../db/schema';
import type { SeasonSummary } from '../../common/types';

export async function findAllSeasons(db: Db): Promise<SeasonSummary[]> {
  const rows = await db
    .select({
      year: seasons.year,
      raceCount: count(races.id),
      completedCount: sql<number>`(count(*) filter (where ${races.status} = 'completed'))::int`,
    })
    .from(seasons)
    .leftJoin(races, eq(races.seasonId, seasons.id))
    .groupBy(seasons.year)
    .orderBy(desc(seasons.year));

  return rows.map((r) => ({ year: r.year, raceCount: r.raceCount, completedCount: r.completedCount }));
}
