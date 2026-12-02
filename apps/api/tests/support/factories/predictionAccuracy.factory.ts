import type { Db } from '../../../src/config/database';
import { predictionAccuracy } from '../../../src/db/schema';
import type { SeasonAccuracy } from '../../../src/common/types';

export async function createPredictionAccuracy(db: Db, seasonId: number, payload: SeasonAccuracy) {
  const [row] = await db
    .insert(predictionAccuracy)
    .values({ seasonId, year: payload.year, payload })
    .returning();
  return row;
}
