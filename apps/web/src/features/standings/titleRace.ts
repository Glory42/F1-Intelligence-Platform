import {
  clinchOutlook, clinchSentence, remainingWeekends, weekendMaxPoints,
  type ClinchOutlook, type Contender, type Entrant, type RaceWeekend, type Weekend,
} from './titleScenario';

export interface Contention {
  alive: boolean;
  maxPoints: number;
  gapToLeader: number;
}

export interface TitleRace {
  weekends: Weekend[];
  // Keyed by contender id: whether they can still catch the leader, and by how much they trail.
  contention: Map<number, Contention>;
  alive: Contender[];
  clinch: ClinchOutlook | null;
  clinchSentence: string | null;
}

// A team's maximum is a one-two; a driver's is a win (plus fastest lap while it scored). The same
// weekend list feeds both the live count and the clinch calculation, so they cannot disagree.
export function titleContention(
  standings: Array<{ id: number; points: number }>,
  weekends: Weekend[],
  year: number,
  entrant: Entrant = 'driver',
): Map<number, Contention> {
  const leaderPoints = Math.max(...standings.map((s) => s.points));
  const available = weekends.reduce((sum, weekend) => sum + weekendMaxPoints(weekend, year, entrant), 0);
  return new Map(
    standings.map((s) => [
      s.id,
      { alive: s.points + available >= leaderPoints, maxPoints: s.points + available, gapToLeader: leaderPoints - s.points },
    ]),
  );
}

export function buildTitleRace(
  contenders: Contender[],
  races: RaceWeekend[],
  year: number,
  entrant: Entrant = 'driver',
): TitleRace {
  const weekends = remainingWeekends(races);
  const contention = titleContention(contenders, weekends, year, entrant);
  const clinch = clinchOutlook(contenders, weekends, year, entrant);
  return {
    weekends,
    contention,
    alive: contenders.filter((c) => contention.get(c.id)?.alive ?? false),
    clinch,
    clinchSentence: clinch ? clinchSentence(clinch, entrant) : null,
  };
}
