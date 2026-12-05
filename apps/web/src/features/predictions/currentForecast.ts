import type { Driver, PreQualiForecast, PredictionOf, Race } from '@/types';

export interface ForecastDriver {
  driver: Driver;
  winProbability: string;
  predictedPosition: number | null;
  podiumProbability: string | null;
}

export interface CurrentForecast {
  drivers: ForecastDriver[];
  modelVersion: string;
  beforeQualifying: boolean;
}

export function forecastDrivers<T extends { driver: Driver; winProbability: string; predictedPosition: number | null }>(
  drivers: T[],
  podium: (d: T) => string | null,
): ForecastDriver[] {
  return drivers.map((d) => ({
    driver: d.driver,
    winProbability: d.winProbability,
    predictedPosition: d.predictedPosition,
    podiumProbability: podium(d),
  }));
}

// One rule for "which forecast is current": the post-qualifying Prediction for this Race wins;
// before qualifying, its pre-quali forecast over the previous lineup stands in.
export function currentForecast(
  race: Race | null,
  prediction: PredictionOf<Record<string, unknown>> | null,
  preQuali: PreQualiForecast | null,
): CurrentForecast | null {
  if (!race) return null;
  if (prediction && prediction.race.id === race.id) {
    return {
      drivers: forecastDrivers(prediction.drivers, (d) => d.podiumProbability),
      modelVersion: prediction.modelVersion,
      beforeQualifying: false,
    };
  }
  if (preQuali && preQuali.race.id === race.id) {
    return {
      drivers: forecastDrivers(preQuali.drivers, () => null),
      modelVersion: preQuali.modelVersion,
      beforeQualifying: true,
    };
  }
  return null;
}
