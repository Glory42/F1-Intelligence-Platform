import { and, asc, eq, isNotNull } from 'drizzle-orm';
import type { Db } from '../../config/database';
import { drivers, fp2LongRunTimes, teams } from '../../db/schema';
import type { LongRunRow } from '../../common/types';
import { toDriver } from '../../common/mappers';

export class LongRunsService {
  // Each driver's quickest practice long run (FP2, else FP1), ranked by median lap.
  async findLongRuns(db: Db, raceId: number): Promise<LongRunRow[]> {
    const rows = await db
      .select({ run: fp2LongRunTimes, driver: drivers, team: teams })
      .from(fp2LongRunTimes)
      .innerJoin(drivers, eq(fp2LongRunTimes.driverId, drivers.id))
      .innerJoin(teams, eq(drivers.teamId, teams.id))
      .where(and(eq(fp2LongRunTimes.raceId, raceId), isNotNull(fp2LongRunTimes.medianLapMs)))
      .orderBy(asc(fp2LongRunTimes.medianLapMs));

    const best = new Map<number, (typeof rows)[number]>();
    for (const r of rows) if (!best.has(r.driver.id)) best.set(r.driver.id, r);
    const ranked = [...best.values()];
    const fastest = ranked[0]?.run.medianLapMs ?? 0;
    return ranked.flatMap((r) => {
      const medianLapMs = r.run.medianLapMs;
      if (medianLapMs === null) return [];
      return [{
        driver: toDriver(r.driver, r.team),
        compound: r.run.compound,
        sessionType: r.run.sessionType,
        medianLapMs,
        stintLength: r.run.stintLength,
        deltaToFastestMs: medianLapMs - fastest,
      }];
    });
  }
}
