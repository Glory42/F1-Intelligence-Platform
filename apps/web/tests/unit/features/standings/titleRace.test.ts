import { describe, expect, it } from 'vitest';
import { buildTitleRace, titleContention } from '@/features/standings/titleRace';
import type { Contender, Weekend } from '@/features/standings/titleScenario';

const gp = (round: number, name = `Round ${round} Grand Prix`): Weekend => ({ round, name, grandPrix: true, sprint: false });
const sprint = (round: number, name = `Round ${round} Grand Prix`): Weekend => ({ round, name, grandPrix: true, sprint: true });
const contender = (id: number, name: string, points: number, finishes: number[] = []): Contender => ({ id, name, points, finishes });

// 2021, before Abu Dhabi: VER and HAM level on 369.5 with one GP (25 + fastest-lap point) left.
const ABU_DHABI_2021 = [
  { id: 33, points: 369.5 },
  { id: 44, points: 369.5 },
  { id: 77, points: 218 },
];

describe('titleContention', () => {
  it('keeps every driver within reach of the leader in contention and eliminates the rest', () => {
    const result = titleContention(ABU_DHABI_2021, [gp(22, 'Abu Dhabi Grand Prix')], 2021);

    expect(result.get(33)).toEqual({ alive: true, maxPoints: 395.5, gapToLeader: 0 });
    expect(result.get(44)).toEqual({ alive: true, maxPoints: 395.5, gapToLeader: 0 });
    expect(result.get(77)).toEqual({ alive: false, maxPoints: 244, gapToLeader: 151.5 });
  });

  it('adds the points still available from remaining sprints (8 a win since 2022, 3 in 2021)', () => {
    const standings = [{ id: 1, points: 300 }, { id: 2, points: 242 }];
    const weekends = [gp(18), sprint(19)];

    expect(titleContention(standings, weekends, 2025).get(2)?.maxPoints).toBe(300);
    expect(titleContention(standings, weekends, 2021).get(2)?.maxPoints).toBe(297);
  });

  it('counts the 26-point weekend while the fastest-lap point existed (2019–2024)', () => {
    const one = [{ id: 1, points: 0 }];
    const maxPoints = (year: number) => titleContention(one, [gp(1)], year).get(1)?.maxPoints;

    expect(maxPoints(2018)).toBe(25);
    expect(maxPoints(2019)).toBe(26);
    expect(maxPoints(2024)).toBe(26);
    expect(maxPoints(2025)).toBe(25);
  });
});

describe('buildTitleRace', () => {
  it('derives the remaining weekends, contention, alive field and clinch sentence from one model', () => {
    const races = [
      { roundNumber: 21, name: 'Qatar Grand Prix', status: 'scheduled', hasSprint: true },
      { roundNumber: 20, name: 'São Paulo Grand Prix', status: 'completed', hasSprint: false },
      { roundNumber: 22, name: 'Abu Dhabi Grand Prix', status: 'scheduled', hasSprint: false },
    ];
    const contenders = [contender(1, 'Verstappen', 400), contender(2, 'Norris', 380)];

    const race = buildTitleRace(contenders, races, 2025);

    expect(race.weekends.map((w) => w.round)).toEqual([21, 22]);
    expect(race.alive.map((c) => c.id)).toEqual([1, 2]);
    expect(race.clinchSentence).toContain('Verstappen');
  });
});
