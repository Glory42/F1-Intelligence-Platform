import { api } from '@/lib/api';
import type { YearLink } from '@/lib/careerYear';
import { getDriverFlagByCode, getNationalityFlag } from '@/lib/f1/countryFlags';
import { driverPredictionRecord, type DriverPredictionRecord } from '@/lib/f1/predictionMath';
import { unwrapSettled } from '@/lib/utils';
import { loadCareerPageData } from '@/features/career/loadCareerPageData';
import type { DriverDetailResponse, DriverHistory, DriverYearStats, TeammateBattle } from '@/types';

export const DRIVER_TABS = [
  { id: 'season', label: 'This season' },
  { id: 'teammate', label: 'Teammate battle' },
  { id: 'career', label: 'Career' },
  { id: 'model', label: 'Model' },
] as const;

export type DriverTab = (typeof DRIVER_TABS)[number]['id'];

export interface DriverPageData {
  tab: DriverTab;
  year: number;
  yearLinks: YearLink[];
  error: string | null;
  career: DriverYearStats[];
  detail: DriverDetailResponse | null;
  headshotUrl: string | null;
  titles: number;
  nationalityFlag: string;
  teammateBattle: TeammateBattle | null;
  driverHistory: DriverHistory | null;
  predictionRecord: DriverPredictionRecord | null;
}

interface DriverTabData {
  detail: DriverDetailResponse;
  teammateBattle: TeammateBattle | null;
  driverHistory: DriverHistory | null;
  predictionRecord: DriverPredictionRecord | null;
}

export async function loadDriverPageData(
  url: URL, driverId: number, now: Date = new Date(),
): Promise<DriverPageData> {
  const frame = await loadCareerPageData<DriverYearStats, DriverTabData>({
    tabs: DRIVER_TABS,
    id: driverId,
    url,
    now,
    fetchCareer: api.getDriverCareer,
    seasonId: (career, year) => career.find((entry) => entry.year === year)?.driverId ?? driverId,
    pathFor: (career, year) => `/drivers/${career.find((entry) => entry.year === year)?.driverId ?? driverId}`,
    missingMessage: 'Driver has no career records',
    fetchTab: async ({ tab, year, seasonId }) => {
      const [detailResult, battleResult, historyResult, tipsResult] = await Promise.allSettled([
        api.getDriverById(driverId, year),
        tab === 'teammate' ? api.getTeammateBattle(seasonId, year) : Promise.resolve(null),
        tab === 'career' ? api.getDriverHistory(seasonId) : Promise.resolve(null),
        tab === 'model' ? api.getPredictionHistory(year) : Promise.resolve(null),
      ]);
      if (detailResult.status === 'rejected') throw detailResult.reason;
      const tips = unwrapSettled(tipsResult, null);
      return {
        detail: detailResult.value,
        teammateBattle: unwrapSettled(battleResult, null),
        driverHistory: unwrapSettled(historyResult, null),
        predictionRecord: tips ? driverPredictionRecord(tips, driverId) : null,
      };
    },
  });

  const detail = frame.detail?.detail ?? null;
  const driver = detail?.driver;
  return {
    tab: frame.tab as DriverTab,
    year: frame.year,
    yearLinks: frame.yearLinks,
    error: frame.error,
    career: frame.career,
    detail,
    headshotUrl: driver?.headshotUrl ?? frame.career.find((entry) => entry.headshotUrl)?.headshotUrl ?? null,
    titles: frame.career.filter((entry) => entry.year < now.getFullYear() && entry.stats?.championshipPosition === 1).length,
    nationalityFlag: driver
      ? (driver.nationality ? getNationalityFlag(driver.nationality) : getDriverFlagByCode(driver.code))
      : '🏁',
    teammateBattle: frame.detail?.teammateBattle ?? null,
    driverHistory: frame.detail?.driverHistory ?? null,
    predictionRecord: frame.detail?.predictionRecord ?? null,
  };
}
