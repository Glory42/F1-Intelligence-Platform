import { QUALIFYING_SESSION } from '../../common/session';
import { raceRoute } from '../../common/route';
import { TelemetryService } from './telemetry.service';

const service = new TelemetryService();
const DRIVER_CODE = /^[A-Za-z0-9]{1,10}$/;

export const TelemetryController = {
  getComparison: raceRoute({
    session: QUALIFYING_SESSION,
    query: ['a', 'b'],
    invalid: ({ query }) => {
      const bad = (['a', 'b'] as const).find((name) => {
        const code = query(name);
        return code !== undefined && !DRIVER_CODE.test(code);
      });
      return bad ? { status: 400, code: 'INVALID_DRIVER', message: `${bad} must be a driver code` } : null;
    },
    load: ({ db, race, session, query }) => service.findComparison(db, race.id, session, [query('a'), query('b')]),
    hasData: (data) => data.laps.length > 0,
  }),
};
