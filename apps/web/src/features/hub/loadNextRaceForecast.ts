import { getCircuitCoordinates } from '@/features/circuits/circuitCoordinates';
import { getWeatherForecast, weekendForecast, type LabelledForecastDay, type RaceSessionDates } from '@/features/circuits/weather';

export type ForecastRace = RaceSessionDates & {
  raceDateUtc: string | null;
  circuit: { circuitKey: string };
};

// Open-Meteo serves 16 days; beyond that the returned Fri/Sat/Sun belong to some later weekend.
const FORECAST_HORIZON_DAYS = 16;
const DAY_MS = 86_400_000;

export async function loadNextRaceForecast(
  race: ForecastRace | null,
  now: Date = new Date(),
): Promise<LabelledForecastDay[] | null> {
  if (!race) return null;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const raceDay = new Date(`${(race.raceDateUtc ?? race.raceDate).slice(0, 10)}T00:00:00Z`).getTime();
  if (raceDay < today || raceDay - today > FORECAST_HORIZON_DAYS * DAY_MS) return null;

  const { lat, lng } = getCircuitCoordinates(race.circuit.circuitKey);
  if (lat === 0 && lng === 0) return null;

  const forecast = await getWeatherForecast(lat, lng, now).catch(() => null);
  return forecast ? weekendForecast(forecast, race) : null;
}
