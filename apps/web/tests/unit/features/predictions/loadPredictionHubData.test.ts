import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('@/lib/api', () => ({
  api: {
    getSeasons: vi.fn(),
    getUpcomingPrediction: vi.fn(),
    getUpcomingPreQuali: vi.fn(),
    getSprintByRaceId: vi.fn(),
    getSprintUpcoming: vi.fn(),
    getIntelStandings: vi.fn(),
    getModelInfo: vi.fn(),
    getPredictionHistory: vi.fn(),
    getPredictionAccuracy: vi.fn(),
    getPredictionBreakdowns: vi.fn(),
  },
}));

import { api } from '@/lib/api';
import { loadPredictionHubData } from '@/features/predictions/loadPredictionHubData';
import type { Driver, PreQualiForecast, PredictionResponse, Race, SeasonSummary, SprintPredictionResponse } from '@/types';

const team = { id: 1, seasonId: 2025, teamKey: 'red-bull', name: 'Red Bull Racing', nationality: 'Austrian' };
const driver: Driver = {
  id: 10, seasonId: 2025, teamId: 1, driverNumber: 1, code: 'VER',
  firstName: 'Max', lastName: 'Verstappen', fullName: 'Max Verstappen', nationality: 'Dutch', headshotUrl: null, team,
};
const race = { id: 1, name: 'Italian Grand Prix', hasSprint: false, raceDate: '2025-09-07' } as Race;
const sprintRace = { ...race, id: 2, name: 'Sprint Grand Prix', hasSprint: true } as Race;
const features = {} as PredictionResponse['drivers'][number]['features'];

function prediction(r: Race = race): PredictionResponse {
  return {
    race: r, predictedWinner: driver, computedAt: '2025-09-07T12:00:00Z', modelVersion: 'weighted-v4', featureInfo: [],
    drivers: [{ driver, winProbability: '0.62', podiumProbability: '0.88', preQualiProbability: null, predictedPosition: 1, gridPosition: 1, features }],
  };
}

function sprintPrediction(): SprintPredictionResponse {
  return { ...prediction(sprintRace), modelVersion: 'sprint-v3' };
}

const preQuali: PreQualiForecast = {
  race, computedAt: '2025-09-06T12:00:00Z', modelVersion: 'pre-quali-v1',
  drivers: [{ driver, winProbability: '0.45', predictedPosition: 1 }],
};

const seasons: SeasonSummary[] = [{ year: 2025, raceCount: 24, completedCount: 10 }];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.getSeasons).mockResolvedValue(seasons);
  vi.mocked(api.getUpcomingPrediction).mockRejectedValue(new Error('none'));
  vi.mocked(api.getUpcomingPreQuali).mockRejectedValue(new Error('none'));
  vi.mocked(api.getSprintByRaceId).mockRejectedValue(new Error('none'));
  vi.mocked(api.getSprintUpcoming).mockRejectedValue(new Error('none'));
  vi.mocked(api.getIntelStandings).mockResolvedValue([]);
  vi.mocked(api.getModelInfo).mockResolvedValue({ gpVersion: 'weighted-v4', sprintVersion: 'sprint-v3', backtest: null });
  vi.mocked(api.getPredictionHistory).mockResolvedValue([]);
  vi.mocked(api.getPredictionAccuracy).mockResolvedValue([]);
  vi.mocked(api.getPredictionBreakdowns).mockRejectedValue(new Error('none'));
});

describe('loadPredictionHubData', () => {
  test('upcoming tab returns the GP panel and the season/model context', async () => {
    vi.mocked(api.getUpcomingPrediction).mockResolvedValue(prediction());

    const data = await loadPredictionHubData(new URL('https://example.com/prediction'));

    expect(data.tab).toBe('upcoming');
    expect(data.year).toBe(2025);
    expect(data.panels.map((p) => p.kind)).toEqual(['gp']);
    expect(data.panels[0].modelVersion).toBe('weighted-v4');
  });

  test('before qualifying it falls back to the pre-quali panel', async () => {
    vi.mocked(api.getUpcomingPreQuali).mockResolvedValue(preQuali);

    const data = await loadPredictionHubData(new URL('https://example.com/prediction'));

    expect(data.panels.map((p) => p.kind)).toEqual(['pre-quali']);
    expect(data.panels[0].drivers[0].podiumProbability).toBeNull();
  });

  test('a sprint weekend puts the sprint panel before the GP', async () => {
    vi.mocked(api.getUpcomingPrediction).mockResolvedValue(prediction(sprintRace));
    vi.mocked(api.getSprintByRaceId).mockResolvedValue(sprintPrediction());

    const data = await loadPredictionHubData(new URL('https://example.com/prediction'));

    expect(data.panels.map((p) => p.kind)).toEqual(['sprint', 'gp']);
  });

  test('scorecard tab loads history, accuracy and breakdowns only', async () => {
    const data = await loadPredictionHubData(new URL('https://example.com/prediction?tab=scorecard&year=2025'));

    expect(data.tab).toBe('scorecard');
    expect(data.panels).toEqual([]);
    expect(api.getPredictionHistory).toHaveBeenCalledWith(2025);
    expect(api.getUpcomingPrediction).not.toHaveBeenCalled();
  });
});
