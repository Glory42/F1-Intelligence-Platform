import { describe, expect, it } from 'bun:test';
import { sql } from 'drizzle-orm';
import { getTestDb } from '../../support/db/test-db';

// A foreign key without a supporting index is a performance trap: deleting or
// updating the parent row has to scan the child table, and every reverse lookup
// ("races for this driver") is a seq scan.
//
// The catalog query deliberately ignores partial indexes. A partial index can
// still be the right answer, but proving that its predicate covers every row
// the query needs is a human decision, so those cases stay in this allowlist
// with the reason.
const EXEMPT_FOREIGN_KEYS: Record<string, string> = {
  'driver_prediction_features.driver_id': 'read by race; the driver join goes up to its primary key',
  'driver_sprint_features.driver_id': 'read by race; the driver join goes up to its primary key',
  'drivers.team_id': 'a season holds ~20 drivers; the season index narrows the scan before the team filter',
  'fp2_long_run_times.driver_id': 'read by race; the driver join goes up to its primary key',
  'lap_times.driver_id': 'read by (race, driver); the race-led unique index covers the filter',
  'pre_quali_predictions.driver_id': 'read by race; the driver join goes up to its primary key',
  'qualifying_lap_telemetry.driver_id': 'read by (race, driver); the race-led filter narrows the rows',
  'qualifying_results.driver_id': 'read by (race, driver); the race-led composite index covers the filter',
  'race_battles.chaser_driver_id': 'read by race; drivers are joined up from their primary key',
  'race_battles.leader_driver_id': 'read by race; drivers are joined up from their primary key',
  'race_lap_traces.driver_id': 'read by race; drivers are joined up from their primary key',
  'race_overtakes.overtaken_driver_id': 'read by race; drivers are joined up from their primary key',
  'race_overtakes.overtaking_driver_id': 'read by race; drivers are joined up from their primary key',
  'race_predictions.predicted_winner_id': 'joined to the winner driver; never filtered by winner',
  'race_stints.driver_id': 'read by race; drivers are joined up from their primary key',
  'sprint_lap_times.driver_id': 'read by race; drivers are joined up from their primary key',
  'sprint_predictions.predicted_winner_id': 'joined to the winner driver; never filtered by winner',
  'sprint_results.driver_id': 'read by race; drivers are joined up from their primary key',
  'team_radio_clips.driver_id': 'read by race; drivers are joined up from their primary key',
  'title_odds_drivers.driver_id': 'read by (season, round); the driver join goes up to its primary key',
  'title_odds_teams.team_id': 'read by (season, round); the team join goes up to its primary key',
};

type ForeignKeyRow = {
  constraint_name: string;
  table_name: string;
  columns: string[];
};

type IndexRow = {
  index_name: string;
  table_name: string;
  columns: string[];
};

const foreignKeyKey = (fk: ForeignKeyRow): string => `${fk.table_name}.${fk.columns.join(',')}`;

const hasLeadingIndex = (fk: ForeignKeyRow, indexes: IndexRow[]): boolean =>
  indexes.some(
    (index) =>
      index.table_name === fk.table_name &&
      fk.columns.every((column, position) => index.columns[position] === column),
  );

describe('foreign-key index coverage', () => {
  it('gives every foreign key a leading index or a documented exemption', async () => {
    const db = getTestDb();
    const [foreignKeys, indexes] = await Promise.all([
      db.execute<ForeignKeyRow>(sql`
        SELECT
          con.conname::text AS constraint_name,
          con.conrelid::regclass::text AS table_name,
          ARRAY(
            SELECT att.attname::text
            FROM unnest(con.conkey) WITH ORDINALITY AS c(attnum, ord)
            JOIN pg_attribute att ON att.attrelid = con.conrelid AND att.attnum = c.attnum
            ORDER BY c.ord
          ) AS columns
        FROM pg_constraint con
        WHERE con.contype = 'f' AND con.connamespace = 'public'::regnamespace
        ORDER BY table_name, constraint_name
      `),
      db.execute<IndexRow>(sql`
        SELECT
          i.indexrelid::regclass::text AS index_name,
          i.indrelid::regclass::text AS table_name,
          ARRAY(
            SELECT att.attname::text
            FROM unnest(i.indkey::int2[]) WITH ORDINALITY AS c(attnum, ord)
            JOIN pg_attribute att ON att.attrelid = i.indrelid AND att.attnum = c.attnum
            WHERE c.ord <= i.indnkeyatts
            ORDER BY c.ord
          ) AS columns
        FROM pg_index i
        WHERE i.indisvalid
          AND i.indpred IS NULL
          AND i.indrelid::regclass::text NOT LIKE 'pg_%'
          AND NOT (0 = ANY(i.indkey::int2[]))
      `),
    ]);

    const missing = foreignKeys.rows.filter((fk) => !hasLeadingIndex(fk, indexes.rows));
    const unexpected = missing.filter((fk) => !(foreignKeyKey(fk) in EXEMPT_FOREIGN_KEYS));
    const missingKeys = new Set(missing.map(foreignKeyKey));
    const staleExemptions = Object.keys(EXEMPT_FOREIGN_KEYS).filter((key) => !missingKeys.has(key));

    expect(unexpected.map((fk) => `${foreignKeyKey(fk)} (${fk.constraint_name})`)).toEqual([]);
    // Keep the allowlist honest: once an index lands, delete its exemption.
    expect(staleExemptions).toEqual([]);
  });
});
