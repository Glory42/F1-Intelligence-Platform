import { integer, jsonb, pgTable, serial, timestamp } from 'drizzle-orm/pg-core';
import type { SeasonAccuracy } from '../../common/types';
import { seasons } from './seasons';

// One row per season: the scorecard aggregate the ETL recomputes after each race
// (data-engine/src/jobs/compute_prediction_accuracy.py). ~4 KB a season.
export const predictionAccuracy = pgTable('prediction_accuracy', {
  id: serial('id').primaryKey(),
  seasonId: integer('season_id').notNull().references(() => seasons.id).unique(),
  year: integer('year').notNull(),
  payload: jsonb('payload').$type<SeasonAccuracy>().notNull(),
  computedAt: timestamp('computed_at', { withTimezone: true }).defaultNow().notNull(),
});
