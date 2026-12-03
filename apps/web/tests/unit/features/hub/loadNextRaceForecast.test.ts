import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadNextRaceForecast, type ForecastRace } from '@/features/hub/loadNextRaceForecast';

const race: ForecastRace = {
  sprintQualifyingDate: null,
  sprintDate: null,
  qualifyingDate: '2026-03-07T05:00:00.000Z',
  raceDate: '2026-03-08',
  raceDateUtc: '2026-03-08T15:00:00.000Z',
  circuit: { circuitKey: 'monza' },
};

function forecastResponse(dates: string[]): Response {
  return new Response(JSON.stringify({
    daily: {
      time: dates,
      temperature_2m_max: dates.map(() => 20),
      temperature_2m_min: dates.map(() => 10),
      precipitation_probability_max: dates.map(() => 30),
      weathercode: dates.map(() => 0),
    },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('loadNextRaceForecast', () => {
  it('labels the race weekend from Open-Meteo days', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL) => forecastResponse(['2026-03-06', '2026-03-07', '2026-03-08']));
    vi.stubGlobal('fetch', fetchMock);

    const forecast = await loadNextRaceForecast(race, new Date('2026-03-02T12:00:00Z'));

    expect(forecast?.map((day) => day.label)).toEqual(['FP', 'QUALI', 'RACE']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('latitude=45.6156');
  });

  it('does not call the feed for a race beyond its 16-day horizon', async () => {
    const fetchMock = vi.fn(async () => forecastResponse([]));
    vi.stubGlobal('fetch', fetchMock);

    await expect(loadNextRaceForecast(race, new Date('2026-02-01T12:00:00Z'))).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stays silent when the feed fails or the circuit has no coordinates', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    await expect(loadNextRaceForecast(race, new Date('2026-03-02T12:00:00Z'))).resolves.toBeNull();

    const noCoordinates = { ...race, circuit: { circuitKey: 'unknown-track' } };
    await expect(loadNextRaceForecast(noCoordinates, new Date('2026-03-02T12:00:00Z'))).resolves.toBeNull();
  });

  it('has no forecast without a next race', async () => {
    await expect(loadNextRaceForecast(null)).resolves.toBeNull();
  });
});
