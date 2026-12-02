import { and, desc, eq, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import type { Db } from '../../config/database';
import { drivers, raceResults, races, teams } from '../../db/schema';
import type { OnThisDay } from '../../common/types';
import { toDriver } from '../../common/mappers';
import { nearestMonthDay } from './history.helpers';

const ON_THIS_DAY = 10;

// Uses the core races table (1980+ in this DB): completed races on the same month-day, or on the
// nearest month-day that has any when the requested one has none.
export class OnThisDayService {
  async findOnThisDay(db: Db, requested: string): Promise<OnThisDay> {
    const monthDay = sql<string>`to_char(${races.raceDate}, 'MM-DD')`;
    const completed = eq(races.status, 'completed');
    let date = requested;
    let rows = await this.racesOn(db, and(completed, eq(monthDay, requested)));
    if (rows.length === 0) {
      const available = await db.selectDistinct({ monthDay }).from(races).where(completed);
      const nearest = nearestMonthDay(requested, available.map((r) => r.monthDay));
      if (nearest) {
        date = nearest;
        rows = await this.racesOn(db, and(completed, eq(monthDay, nearest)));
      }
    }
    return {
      requested,
      date,
      races: rows.map((r) => ({
        raceId: r.race.id,
        year: Number(r.race.raceDate.slice(0, 4)),
        name: r.race.name,
        winner: r.driver && r.team ? toDriver(r.driver, r.team) : null,
      })),
    };
  }

  private racesOn(db: Db, where: SQL | undefined) {
    return db
      .select({ race: races, driver: drivers, team: teams })
      .from(races)
      .leftJoin(raceResults, and(eq(raceResults.raceId, races.id), eq(raceResults.finishPosition, 1)))
      .leftJoin(drivers, eq(raceResults.driverId, drivers.id))
      .leftJoin(teams, eq(drivers.teamId, teams.id))
      .where(where)
      .orderBy(desc(races.raceDate))
      .limit(ON_THIS_DAY);
  }
}
