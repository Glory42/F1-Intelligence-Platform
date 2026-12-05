import { RACE_SESSION } from '../../common/session';
import { raceRoute } from '../../common/route';
import { SessionPageService } from './session-page.service';

const service = new SessionPageService();

export const RacePageController = {
  getPage: raceRoute({
    session: RACE_SESSION,
    load: ({ db, race, circuit, session }) => service.findPage(db, race, circuit, session),
    missing: (raceId) => `No page for race ${raceId}`,
  }),
};
