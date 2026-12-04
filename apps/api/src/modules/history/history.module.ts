import { Hono } from 'hono';
import type { Bindings } from '../../common/types';
import { HistoryController } from './history.controller';
import { HistoryProfileController } from './history-profile.controller';

const historyModule = new Hono<{ Bindings: Bindings }>();

historyModule.get('/records', HistoryController.getRecords);
historyModule.get('/milestones', HistoryController.getMilestones);
historyModule.get('/lineages', HistoryController.getLineages);
historyModule.get('/drivers/:f1dbId', HistoryProfileController.getDriver);
historyModule.get('/constructors/:f1dbId', HistoryProfileController.getConstructor);
historyModule.get('/on-this-day', HistoryController.getOnThisDay);

export default historyModule;
