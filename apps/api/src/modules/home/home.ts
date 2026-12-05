import { Hono } from 'hono';
import { readsQuery } from '../../common/query-params';
import type { Bindings, HomeResponse, Race } from '../../common/types';
import { createDb, type Db } from '../../config/database';
import { cacheControlForActive } from '../../common/cache';
import { GP } from '../../common/session-kind';
import { isCompleted, remainingRaces } from '../../common/race-status';
import { findUpcomingPrediction } from '../../common/session-reads';
import { activeSeasonYear } from '../../common/active-season';
import { findAllSeasons } from '../seasons/seasons.service';
import { RacesService } from '../races/races.service';
import { DriversService } from '../drivers/drivers.service';
import { TeamsService } from '../teams/teams.service';
import { PredictionsService } from '../predictions/predictions.service';
import { TitleOddsService } from '../predictions/title-odds.service';
import { PreQualiService } from '../predictions/pre-quali.service';
import { RecapService } from '../race-story/recap.service';

const races = new RacesService();
const drivers = new DriversService();
const teams = new TeamsService();
const predictions = new PredictionsService();
const titleOdds = new TitleOddsService();
const preQuali = new PreQualiService();
const recaps = new RecapService();

function lastCompleted(list: Race[]): Race | null {
  return list.filter((r) => isCompleted(r.status)).sort((a, b) => b.roundNumber - a.roundNumber)[0] ?? null;
}

function nextScheduled(list: Race[]): Race | null {
  return remainingRaces(list).sort((a, b) => a.roundNumber - b.roundNumber)[0] ?? null;
}

// The dashboard's one read: the page's nine calls answered from a single Neon round trip each.
export async function loadHome(db: Db, now: Date = new Date()): Promise<HomeResponse> {
  const seasons = await findAllSeasons(db);
  const year = activeSeasonYear(seasons, now);
  const [raceList, prediction, driverStandings, teamStandings, odds, history, forecast] = await Promise.all([
    races.findAll(db, year),
    findUpcomingPrediction(db, GP),
    drivers.findStandings(db, year),
    teams.findStandings(db, year),
    titleOdds.findTitleOdds(db, year),
    predictions.findHistory(db, year),
    preQuali.findUpcoming(db),
  ]);
  const lastRace = lastCompleted(raceList);
  const nextRace = prediction?.race ?? nextScheduled(raceList);
  const [recap, detail] = lastRace
    ? await Promise.all([recaps.findRecap(db, lastRace.id), races.findDetailById(db, lastRace.id)])
    : [null, null];
  return {
    year, seasons, races: raceList, nextRace, lastRace, prediction, preQuali: forecast,
    drivers: driverStandings, teams: teamStandings, titleOdds: odds, history, recap, detail,
  };
}

const homeModule = new Hono<{ Bindings: Bindings }>();

// Spans the whole active season (scheduled races, standings, odds), so it never matches a completed race's TTL.
homeModule.get('/', readsQuery([], async (c) => {
  const data = await loadHome(createDb(c.env.DATABASE_URL));
  c.header('Cache-Control', cacheControlForActive());
  return c.json({ data, error: null });
}));

export default homeModule;
