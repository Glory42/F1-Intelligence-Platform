import { describe, expect, it } from 'vitest';
import { currentForecast, forecastDrivers } from '@/features/predictions/currentForecast';
import type { Driver, PreQualiForecast, PredictionResponse, Race } from '@/types';

const team = { id: 1, seasonId: 2025, teamKey: 'red-bull', name: 'Red Bull Racing', nationality: 'Austrian' };
const driver: Driver = {
  id: 10, seasonId: 2025, teamId: 1, driverNumber: 1, code: 'VER',
  firstName: 'Max', lastName: 'Verstappen', fullName: 'Max Verstappen', nationality: 'Dutch', headshotUrl: null, team,
};
const race = { id: 1, name: 'Italian Grand Prix' } as Race;
const features = {} as PredictionResponse['drivers'][number]['features'];

const prediction: PredictionResponse = {
  race, predictedWinner: driver, computedAt: '2025-09-07T12:00:00Z', modelVersion: 'weighted-v4', featureInfo: [],
  drivers: [{ driver, winProbability: '0.62', podiumProbability: '0.88', preQualiProbability: null, predictedPosition: 1, gridPosition: 1, features }],
};
const preQuali: PreQualiForecast = {
  race, computedAt: '2025-09-06T12:00:00Z', modelVersion: 'pre-quali-v1',
  drivers: [{ driver, winProbability: '0.45', predictedPosition: 1 }],
};

describe('currentForecast', () => {
  it('prefers the post-qualifying Prediction for this Race', () => {
    const current = currentForecast(race, prediction, preQuali);

    expect(current).toMatchObject({ modelVersion: 'weighted-v4', beforeQualifying: false });
    expect(current?.drivers[0]).toMatchObject({ winProbability: '0.62', podiumProbability: '0.88' });
  });

  it('falls back to the pre-qualifying forecast over the previous lineup', () => {
    const current = currentForecast(race, null, preQuali);

    expect(current).toMatchObject({ modelVersion: 'pre-quali-v1', beforeQualifying: true });
    expect(current?.drivers[0]).toMatchObject({ winProbability: '0.45', podiumProbability: null });
  });

  it('ignores a forecast for another Race', () => {
    expect(currentForecast({ ...race, id: 2 } as Race, prediction, preQuali)).toBeNull();
  });

  it('maps a model row to the page shape', () => {
    expect(forecastDrivers(prediction.drivers, (d) => d.podiumProbability)[0]).toMatchObject({
      driver, winProbability: '0.62', podiumProbability: '0.88',
    });
  });
});
