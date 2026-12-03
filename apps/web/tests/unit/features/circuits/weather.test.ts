import { describe, expect, it } from 'vitest';
import { sessionLabelsForRace, weekendForecast, type ForecastDay } from '@/features/circuits/weather';

describe('sessionLabelsForRace', () => {
  it('labels a conventional weekend from the stored session dates', () => {
    const labels = sessionLabelsForRace({
      sprintQualifyingDate: null,
      sprintDate: null,
      qualifyingDate: '2026-03-07T05:00:00.000Z',
      raceDate: '2026-03-08',
    });

    expect(labels).toEqual({ '2026-03-07': 'QUALI', '2026-03-08': 'RACE' });
  });

  it('labels sprint sessions instead of calling Saturday FP', () => {
    const labels = sessionLabelsForRace({
      sprintQualifyingDate: '2026-03-13T05:00:00.000Z',
      sprintDate: '2026-03-14T04:00:00.000Z',
      qualifyingDate: '2026-03-14T08:00:00.000Z',
      raceDate: '2026-03-15',
    });

    expect(labels).toEqual({
      '2026-03-13': 'SQ',
      '2026-03-14': 'SPRINT · QUALI',
      '2026-03-15': 'RACE',
    });
  });

  it('has no labels without an upcoming race', () => {
    expect(sessionLabelsForRace(undefined)).toEqual({});
  });
});

describe('weekendForecast', () => {
  const day = (date: string): ForecastDay => ({ date, tempMax: 20, tempMin: 10, rainProb: 10, weatherCode: 0 });
  const conventional = {
    sprintQualifyingDate: null,
    sprintDate: null,
    qualifyingDate: '2026-03-07T05:00:00.000Z',
    raceDate: '2026-03-08',
  };

  it('keeps only the race weekend, giving Friday its FP label', () => {
    const forecast = ['2026-02-27', '2026-03-06', '2026-03-07', '2026-03-08', '2026-03-13'].map(day);

    expect(weekendForecast(forecast, conventional).map((d) => [d.date, d.label])).toEqual([
      ['2026-03-06', 'FP'],
      ['2026-03-07', 'QUALI'],
      ['2026-03-08', 'RACE'],
    ]);
  });

  it('uses the sprint labels when the weekend has sprint sessions', () => {
    const forecast = ['2026-03-13', '2026-03-14', '2026-03-15'].map(day);

    expect(weekendForecast(forecast, {
      sprintQualifyingDate: '2026-03-13T05:00:00.000Z',
      sprintDate: '2026-03-14T04:00:00.000Z',
      qualifyingDate: '2026-03-14T08:00:00.000Z',
      raceDate: '2026-03-15',
    }).map((d) => d.label)).toEqual(['SQ', 'SPRINT · QUALI', 'RACE']);
  });

  it('drops forecast days that are not part of the race weekend', () => {
    expect(weekendForecast([day('2026-03-20')], conventional)).toEqual([]);
  });
});
