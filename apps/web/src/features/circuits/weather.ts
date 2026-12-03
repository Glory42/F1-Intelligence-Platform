import type { Race } from '@/types';

export interface ForecastDay {
  date: string;
  tempMax: number;
  tempMin: number;
  rainProb: number;
  weatherCode: number;
}

const WEATHER_API = import.meta.env.WEATHER_API_URL ?? 'https://api.open-meteo.com';

// Only surfaces the upcoming Fri/Sat/Sun (FP, quali, race): skips any other days and past days.
export async function getWeatherForecast(lat: number, lng: number, now: Date = new Date()): Promise<ForecastDay[]> {
  const url = `${WEATHER_API}/v1/forecast?latitude=${lat}&longitude=${lng}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weathercode&timezone=auto&forecast_days=16`;
  // A live third party must never hold the render open.
  const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const data = await res.json();

  const today = now.toISOString().slice(0, 10);
  const days: ForecastDay[] = [];
  for (let i = 0; i < data.daily.time.length; i++) {
    const date = data.daily.time[i];
    if (date < today) continue;
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (weekday !== 5 && weekday !== 6 && weekday !== 0) continue;
    days.push({
      date,
      tempMax: Math.round(data.daily.temperature_2m_max[i]),
      tempMin: Math.round(data.daily.temperature_2m_min[i]),
      rainProb: Math.round(data.daily.precipitation_probability_max[i] ?? 0),
      weatherCode: data.daily.weathercode[i],
    });
    if (days.length === 3) break;
  }
  return days;
}

export type RaceSessionDates = Pick<Race, 'sprintQualifyingDate' | 'sprintDate' | 'qualifyingDate' | 'raceDate'>;

// The rows come back date-only; map the race's own sessions onto those dates.
export function sessionLabelsForRace(race: RaceSessionDates | undefined): Record<string, string> {
  const labels: Record<string, string> = {};
  if (!race) return labels;
  const add = (date: string | null | undefined, label: string) => {
    if (!date) return;
    const day = date.slice(0, 10);
    labels[day] = labels[day] ? `${labels[day]} · ${label}` : label;
  };
  add(race.sprintQualifyingDate, 'SQ');
  add(race.sprintDate, 'SPRINT');
  add(race.qualifyingDate, 'QUALI');
  add(race.raceDate, 'RACE');
  return labels;
}

export type LabelledForecastDay = ForecastDay & { label: string };

// Only the race weekend's Fri–Sun: a race three weeks out would otherwise show some later weekend's days.
export function weekendForecast(forecast: ForecastDay[], race: RaceSessionDates): LabelledForecastDay[] {
  const raceDay = race.raceDate.slice(0, 10);
  const day = new Date(`${raceDay}T00:00:00Z`);
  const friday = new Date(day);
  friday.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 2) % 7));
  const start = friday.toISOString().slice(0, 10);
  const labels = sessionLabelsForRace(race);
  return forecast
    .filter((entry) => entry.date >= start && entry.date <= raceDay)
    .map((entry) => ({ ...entry, label: labels[entry.date] ?? 'FP' }));
}
