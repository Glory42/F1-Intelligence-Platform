import { Hono } from 'hono';
import type { Bindings } from '../../common/types';
import { RacePageController } from './race-page.controller';

const racePageModule = new Hono<{ Bindings: Bindings }>();

racePageModule.get('/:id/page', RacePageController.getPage);

export default racePageModule;
