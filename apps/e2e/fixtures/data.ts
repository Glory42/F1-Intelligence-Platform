import type {
  Circuit, Team, Driver, Race, RaceResult, QualifyingResult, LapSummary,
  GpFeatures, DriverPrediction, PredictionResponse, RaceDetailResponse,
  PredictionHistoryItem, SeasonAccuracy, AccuracyBreakdowns, IntelStandingRow, SeasonSummary, ModelInfo, CircuitDetailResponse,
  DriverSeasonStats, DriverYearStats, DriverDetailResponse, TeamSeasonStats, TeamYearStats,
  TeamDetailResponse, DriverStanding,
  FeatureInfo, GpFeatureKey, DriverSprintPrediction, SprintPredictionResponse,
  SprintResult, SprintDetailResponse, RaceControlMessage, RaceOvertake, TeamRadioClip,
  StrategyResponse, StrategyInsightsResponse, LongRunRow, PitCrewRanking, TeamStanding, TitleOddsResponse,
  RacecraftRow, TeammateBattle, RaceStoryResponse, TelemetryResponse, LapTelemetrySamples,
  HistoryRecords, HistoryMilestones, ConstructorLineage, DriverHistory, TeamHistory, RaceRecap, OnThisDay, TeamPitStop, CircuitTelemetry,
  GlobalSearchResponse, HomeResponse, StatusResponse, RacePageEvents, RacePagePrediction, RacePageResponse,
  SitemapResponse, HistoryDriverProfile, HistoryConstructorProfile,
} from '../../web/src/types';

export const circuit: Circuit = {
  id: 5, circuitKey: 'monza', name: 'Autodromo Nazionale Monza', country: 'Italy', city: 'Monza',
  lapCount: 53, trackLengthKm: '5.793', overtakeRate: '0.850',
  numberOfCorners: 11, drsZones: 2, scProbability: '0.300', trackCategory: 'high_speed', imageUrl: null,
};

// Raced before but not on the current calendar: splits "this season" from "all circuits".
export const pastCircuit: Circuit = {
  ...circuit, id: 6, circuitKey: 'hockenheimring', name: 'Hockenheimring', country: 'Germany', city: 'Hockenheim',
  lapCount: 67, trackLengthKm: '4.574', numberOfCorners: 17, drsZones: 2, overtakeRate: '0.550', scProbability: '0.400',
  trackCategory: 'high_downforce',
};

export const team: Team = {
  id: 1, seasonId: 2025, teamKey: 'red-bull', name: 'Red Bull Racing', nationality: 'Austrian',
};

export const teamB: Team = {
  id: 2, seasonId: 2025, teamKey: 'ferrari', name: 'Ferrari', nationality: 'Italian',
};

export const driver: Driver = {
  id: 10, seasonId: 2025, teamId: 1, driverNumber: 1, code: 'VER',
  firstName: 'Max', lastName: 'Verstappen', fullName: 'Max Verstappen',
  nationality: 'Dutch', headshotUrl: null, team,
};

export const driverB: Driver = {
  id: 11, seasonId: 2025, teamId: 2, driverNumber: 16, code: 'LEC',
  firstName: 'Charles', lastName: 'Leclerc', fullName: 'Charles Leclerc',
  nationality: 'Monegasque', headshotUrl: null, team: teamB,
};

export const race: Race = {
  id: 1, seasonId: 2025, roundNumber: 16, name: 'Italian Grand Prix',
  raceDate: '2025-09-07', raceDateUtc: '2025-09-07T13:00:00.000Z',
  status: 'completed', eventFormat: 'conventional',
  qualifyingDate: '2025-09-06T14:00:00.000Z', sprintDate: null, sprintQualifyingDate: null,
  hasSprint: false, weather: 'dry',
  safetyCarLaps: 0, vscLaps: 0, airTempAvg: '24.5', trackTempAvg: '38.2', humidityAvg: '45.0',
  sprintWeather: null, sprintSafetyCarLaps: null, sprintVscLaps: null,
  sprintAirTempAvg: null, sprintTrackTempAvg: null, sprintHumidityAvg: null,
  circuit,
};

const term = (value: number, contribution: number) => ({ value, contribution });
const poleFeatures: GpFeatures = {
  grid: term(0, 0.6), qualiPace: term(0, 0.3), teamQualiPace: term(-0.1, 0.2), driverPoints: term(15, 0.3),
  teammateEdge: term(0.2, 0.05), gridProcessional: term(0, 0.4), teamRacePace: term(-0.08, 0.5),
};
const secondFeatures: GpFeatures = {
  grid: term(-0.69, 0.1), qualiPace: term(-0.1, 0.2), teamQualiPace: term(-0.3, 0.1), driverPoints: term(19, 0.5),
  teammateEdge: term(0.1, 0.02), gridProcessional: term(-0.35, 0.2), teamRacePace: term(-0.42, 0.1),
};

// The API serves these from apps/api common/feature-manifest.ts.
const gpFeatureInfo: FeatureInfo<GpFeatureKey>[] = [
  { key: 'grid', label: 'Grid Slot', shortLabel: 'Grid Slot', importance: 20 },
  { key: 'qualiPace', label: 'Qualifying Pace', shortLabel: 'Quali Pace', importance: 11 },
  { key: 'teamQualiPace', label: 'Team Qualifying Pace', shortLabel: 'Team Quali', importance: 12 },
  { key: 'driverPoints', label: 'Driver Form', shortLabel: 'Driver Form', importance: 18 },
  { key: 'teammateEdge', label: 'Teammate Edge', shortLabel: 'Teammate Edge', importance: 4 },
  { key: 'gridProcessional', label: 'Grid × Hard-to-Pass Track', shortLabel: 'Grid × Track', importance: 17 },
  { key: 'teamRacePace', label: 'Team Race Pace', shortLabel: 'Race Pace', importance: 18 },
];

const driverPredictions: DriverPrediction[] = [
  { driver, winProbability: '0.62000', podiumProbability: '0.88000', preQualiProbability: '0.45000', predictedPosition: 1, gridPosition: 1, features: poleFeatures },
  { driver: driverB, winProbability: '0.38000', podiumProbability: '0.79000', preQualiProbability: null, predictedPosition: 2, gridPosition: 2, features: secondFeatures },
];

export const predictionResponse: PredictionResponse = {
  race, predictedWinner: driver, computedAt: '2025-09-07T12:00:00.000Z',
  modelVersion: 'weighted-v4', featureInfo: gpFeatureInfo, drivers: driverPredictions,
};

const raceResults: RaceResult[] = [
  { id: 1, raceId: 1, driverId: 10, finishPosition: 1, gridPosition: 1, points: '25', status: 'Finished', fastestLap: true, driver },
  { id: 2, raceId: 1, driverId: 11, finishPosition: 2, gridPosition: 2, points: '18', status: 'Finished', fastestLap: false, driver: driverB },
];

const qualifyingResults: QualifyingResult[] = [
  { id: 1, driverId: 10, gridPosition: 1, q1TimeMs: 80000, q2TimeMs: 79500, q3TimeMs: 79000, sector1Ms: 25000, sector2Ms: 27000, sector3Ms: 27000, speedSt: '345.2', driver },
  { id: 2, driverId: 11, gridPosition: 2, q1TimeMs: 80200, q2TimeMs: 79700, q3TimeMs: 79200, sector1Ms: 25100, sector2Ms: 27050, sector3Ms: 27050, speedSt: '344.1', driver: driverB },
];

const laps: LapSummary[] = [
  { driverId: 10, fastestLapMs: 82500, avgLapMs: 84000, totalLaps: 53, driver },
  { driverId: 11, fastestLapMs: 82700, avgLapMs: 84200, totalLaps: 53, driver: driverB },
];

export const raceDetailResponse: RaceDetailResponse = {
  race, results: raceResults, qualifying: qualifyingResults, laps,
};

export const raceControlMessages: RaceControlMessage[] = [
  {
    id: 1, raceId: 1, date: '2025-09-07T13:00:01.000Z', category: 'SafetyCar',
    flag: null, lapNumber: 1, driverNumber: null, scope: null, sector: null,
    message: 'SAFETY CAR DEPLOYED',
  },
  {
    id: 2, raceId: 1, date: '2025-09-07T13:12:30.000Z', category: 'Flag',
    flag: 'YELLOW', lapNumber: 5, driverNumber: 16, scope: 'Sector', sector: 4,
    message: 'YELLOW IN TRACK SECTOR 4',
  },
];

export const raceOvertakes: RaceOvertake[] = [
  { id: 1, raceId: 1, date: '2025-09-07T13:20:07.000Z', overtakingDriverId: 10, overtakenDriverId: 11, position: 2 },
];

export const teamRadioClips: TeamRadioClip[] = [
  { id: 1, raceId: 1, driverId: 10, date: '2025-09-07T13:45:52.000Z', recordingUrl: 'https://example.com/clip-ver.mp3' },
];

export const accuracyBreakdowns: AccuracyBreakdowns = {
  year: 2025, minSample: 5,
  circuits: [
    { key: 'monza', label: 'Autodromo Nazionale Monza', races: 6, hits: 4, accuracyPct: 67, brier: 0.301, suppressed: false },
    { key: 'spa', label: 'Spa-Francorchamps', races: 1, hits: 1, accuracyPct: null, brier: null, suppressed: true },
  ],
  teams: [
    { key: 'red-bull', label: 'Red Bull Racing', races: 5, hits: 3, accuracyPct: 60, brier: 0.288, suppressed: false },
  ],
  gridBands: [
    { key: 'p1', label: 'P1', races: 4, hits: 3, accuracyPct: 75, brier: 0.254, suppressed: false },
    { key: 'p4-10', label: 'P4–10', races: 2, hits: 1, accuracyPct: null, brier: null, suppressed: true },
  ],
};

export const accuracyBreakdowns2026: AccuracyBreakdowns = {
  ...accuracyBreakdowns, year: 2026,
  circuits: [{ ...accuracyBreakdowns.circuits[0], races: 3, hits: 2, accuracyPct: null, brier: null, suppressed: true }],
};

export const predictionHistory: PredictionHistoryItem[] = [
  {
    raceId: 1, raceName: 'Italian Grand Prix', raceDate: '2025-09-07', roundNumber: 16, circuit,
    predictedWinner: driver, actualWinner: driver, winProbability: '0.62000',
    correct: true, computedAt: '2025-09-07T12:00:00.000Z', isSprint: false,
    actualWinnerPredictedPosition: 1, modelVersion: 'weighted-v4',
  },
];

// 2026: the model called round 18 but tipped VER for round 19, which LEC won from VER's #2 spot.
export const predictionHistory2026: PredictionHistoryItem[] = [
  { ...predictionHistory[0], raceId: 29, roundNumber: 18 },
  {
    ...predictionHistory[0], raceId: 30, roundNumber: 19, actualWinner: driverB, correct: false,
    actualWinnerPredictedPosition: 2,
  },
];

// 2025: the model beats both baselines on Brier; 2024: it loses to the pole baseline.
export const seasonAccuracy: SeasonAccuracy[] = [
  {
    year: 2025,
    gp: { races: 1, correct: 1, accuracyPct: 100 },
    sprint: { races: 0, correct: 0, accuracyPct: null },
    overall: { races: 1, correct: 1, accuracyPct: 100 },
    calibration: {
      races: 24, poleWinRate: 0.42,
      bins: [
        { from: 0, predictions: 380, wins: 4, probabilitySum: 9.5 },
        { from: 0.3, predictions: 40, wins: 13, probabilitySum: 13.6 },
        { from: 0.6, predictions: 20, wins: 7, probabilitySum: 13.4 },
      ],
      model: { brier: 0.071, logLoss: 1.512 },
      pole: { brier: 0.083, logLoss: 1.874 },
      uniform: { brier: 0.95, logLoss: 2.996 },
    },
  },
  {
    year: 2024,
    gp: { races: 24, correct: 11, accuracyPct: 46 },
    sprint: { races: 6, correct: 2, accuracyPct: 33 },
    overall: { races: 30, correct: 13, accuracyPct: 43 },
    calibration: {
      races: 24, poleWinRate: 0.42,
      bins: [{ from: 0, predictions: 400, wins: 8, probabilitySum: 10.1 }],
      model: { brier: 0.091, logLoss: 1.902 },
      pole: { brier: 0.083, logLoss: 1.874 },
      uniform: { brier: 0.95, logLoss: 2.996 },
    },
  },
];

export const intelStandings: IntelStandingRow[] = [
  {
    driver, rawWeightedScore: '1.850000',
    winProbability: '0.62000', predictedPosition: 1, overallScore: 0.68,
    sprintWins: 0, sprintPodiums: 0, sprintTotalPoints: '0', championshipPoints: '350.0',
  },
  {
    driver: driverB, rawWeightedScore: '1.220000',
    winProbability: '0.38000', predictedPosition: 2, overallScore: 0.52,
    sprintWins: 0, sprintPodiums: 0, sprintTotalPoints: '0', championshipPoints: '210.0',
  },
];

export const seasons: SeasonSummary[] = [
  { year: 2026, raceCount: 24, completedCount: 19 },
  { year: 2025, raceCount: 16, completedCount: 16 },
  { year: 2024, raceCount: 24, completedCount: 24 },
];

export const modelInfo: ModelInfo = {
  gpVersion: 'weighted-v4', sprintVersion: 'sprint-v3',
  backtest: {
    modelVersion: 'weighted-v4',
    seasons: {
      2024: { logLoss: 1.5676, brier: 0.6889 },
      2025: { logLoss: 1.0349, brier: 0.5424 },
    },
    allSeasons: { logLoss: 1.2084, brier: 0.5655 },
    tolerance: 0.2,
    minRaces: 10,
  },
};

const driverSeasonStats: DriverSeasonStats = {
  racesEntered: 16, racesFinished: 15, wins: 8, podiums: 12, poles: 6,
  totalPoints: '350', championshipPosition: 1, avgFinishPosition: '2.1',
  winRate: '0.500', avgPositionGain: '1.2', dnfCount: 1, dnfRate: '0.06',
  avgSector1Ms: null, avgSector2Ms: null, avgSector3Ms: null, topSpeedAvg: null, teammateQualiDelta: null,
  sprintTotalPoints: '0', championshipPoints: '350.0', updatedAt: '2025-09-07T16:00:00.000Z',
};

const driverBSeasonStats: DriverSeasonStats = {
  ...driverSeasonStats, wins: 3, podiums: 9, poles: 2, totalPoints: '210', championshipPoints: '210.0', championshipPosition: 2,
};

export const driverCareer: DriverYearStats[] = [
  { year: 2026, driverId: 10, driverNumberThatYear: 1, teamName: 'Red Bull Racing', headshotUrl: null, stats: driverSeasonStats },
];

export const driverBCareer: DriverYearStats[] = [
  { year: 2026, driverId: 11, driverNumberThatYear: 16, teamName: 'Ferrari', headshotUrl: null, stats: driverBSeasonStats },
];

export const driverDetailResponse: DriverDetailResponse = {
  driver,
  seasonStats: driverSeasonStats,
  recentResults: [
    { ...raceResults[0], race: { name: 'Italian Grand Prix', raceDate: '2025-09-07' } },
  ],
};

export const driverBDetailResponse: DriverDetailResponse = {
  driver: driverB,
  seasonStats: driverBSeasonStats,
  recentResults: [
    { ...raceResults[1], race: { name: 'Italian Grand Prix', raceDate: '2025-09-07' } },
  ],
};

const teamSeasonStats: TeamSeasonStats = {
  racesCompleted: 16, wins: 8, podiums: 15, totalPoints: '600',
  championshipPosition: 1, avgFinishPosition: '3.5', carPerformanceScore: '0.85',
  dnfCount: 2, reliabilityScore: '0.90', sprintTotalPoints: '0', championshipPoints: '600.0', updatedAt: '2025-09-07T16:00:00.000Z',
};

export const teamCareer: TeamYearStats[] = [
  { year: 2026, teamId: 1, stats: teamSeasonStats },
];

// Red Bull's 2026 stops: median 2.45 s, best 2.04 s, matching its pit crew ranking row.
export const teamPitStops: TeamPitStop[] = [
  { raceId: 30, roundNumber: 19, raceName: 'Italian Grand Prix', driver, lapNumber: 18, stationaryMs: 2450 },
  { raceId: 30, roundNumber: 19, raceName: 'Italian Grand Prix', driver, lapNumber: 36, stationaryMs: 2040 },
  { raceId: 31, roundNumber: 20, raceName: 'Italian Grand Prix', driver, lapNumber: 22, stationaryMs: 2600 },
];

export const teamDetailResponse: TeamDetailResponse = {
  team, seasonStats: teamSeasonStats, drivers: [driver],
};

const teamBSeasonStats: TeamSeasonStats = {
  ...teamSeasonStats, wins: 4, podiums: 10, totalPoints: '410', championshipPoints: '410.0', championshipPosition: 2,
  avgFinishPosition: '4.8', carPerformanceScore: '0.78', reliabilityScore: '0.86',
};

export const teamBCareer: TeamYearStats[] = [
  { year: 2026, teamId: 2, stats: teamBSeasonStats },
];

export const teamBDetailResponse: TeamDetailResponse = {
  team: teamB, seasonStats: teamBSeasonStats, drivers: [driverB],
};

export const teamsListResponse: Team[] = [team, teamB];

export const driverStandingsResponse: DriverStanding[] = [
  { driver, stats: driverSeasonStats },
  { driver: driverB, stats: driverBSeasonStats },
];

export const driversListResponse: Driver[] = [driver, driverB];

export const statusResponse: StatusResponse = {
  generatedAt: '2025-09-08T09:00:00.000Z',
  standingsUpdatedAt: '2025-09-07T16:00:00.000Z',
  lastRace: { id: 1, name: 'Italian Grand Prix', year: 2025, roundNumber: 16, raceDate: '2025-09-07', status: 'completed' },
  seasons: [{
    year: 2025, races: 17, completed: 16, withResults: 16, withQualifying: 16, withPredictions: 16,
    resultsMissing: 0, qualifyingMissing: 0, predictionsMissing: 0,
    accuracyComputedAt: '2025-09-08T08:00:00.000Z',
  }],
};

export const globalSearchResponse: GlobalSearchResponse = {
  drivers: [driver, driverB], teams: [team, teamB], circuits: [circuit],
  races: [{
    id: 1, name: 'Italian Grand Prix', year: 2025, roundNumber: 16,
    circuitKey: 'monza', circuitName: 'Autodromo Nazionale Monza',
    winner: { code: 'VER', fullName: 'Max Verstappen' },
  }],
};

export const circuitDetailResponse: CircuitDetailResponse = {
  outlinePath: 'M0,750L1000,750L1000,250L0,250Z',
  circuit,
  history: [
    { raceId: 1, raceName: 'Italian Grand Prix', raceDate: '2025-09-07', year: 2025, hasSprint: false, winner: driver },
  ],
  fastestLap: { timeMs: 80800, driver, year: 2024 },
  dominance: {
    all: { constructors: [{ team, wins: 5 }], drivers: [{ driver, wins: 5 }] },
    modern: { constructors: [{ team, wins: 3 }], drivers: [{ driver, wins: 3 }] },
    legacy: { constructors: [], drivers: [] },
    nineties: { constructors: [], drivers: [] },
  },
  weatherStats: { dry: 8, wet: 1, mixed: 0, unknown: 0 },
  qualifyingImpact: { poleToWinRate: 0.5, avgWinnerGridPos: 1.8 },
  safetyCarStats: { avgScLaps: 2.1, scRaceRate: 0.4 },
};

export const circuitDetailResponseB: CircuitDetailResponse = {
  ...circuitDetailResponse,
  circuit: pastCircuit,
  history: [
    { raceId: 2, raceName: 'German Grand Prix', raceDate: '2019-07-28', year: 2019, hasSprint: false, winner: driverB },
  ],
  dominance: {
    all: { constructors: [{ team: teamB, wins: 4 }], drivers: [{ driver: driverB, wins: 4 }] },
    modern: { constructors: [{ team: teamB, wins: 2 }], drivers: [{ driver: driverB, wins: 2 }] },
    legacy: { constructors: [], drivers: [] },
    nineties: { constructors: [], drivers: [] },
  },
};

export const sprintRace: Race = {
  ...race, id: 2, roundNumber: 17, name: 'São Paulo Grand Prix',
  raceDate: '2025-11-09', raceDateUtc: '2025-11-09T17:00:00.000Z',
  status: 'sprint_done', eventFormat: 'sprint', hasSprint: true,
  sprintDate: '2025-11-08T14:00:00.000Z', sprintQualifyingDate: '2025-11-07T18:00:00.000Z',
  sprintWeather: 'dry', sprintSafetyCarLaps: 1, sprintVscLaps: 0,
  sprintAirTempAvg: '22.0', sprintTrackTempAvg: '35.0', sprintHumidityAvg: '55.0',
};

// sprint-v3 is weighted-v4 on the sprint grid: the GP's features, weights and shape.
const sprintFeatureScores: GpFeatures = { ...poleFeatures };

const sprintDriverPredictions: DriverSprintPrediction[] = [
  { driver, winProbability: '0.58000', podiumProbability: null, preQualiProbability: null, predictedPosition: 1, gridPosition: 1, features: sprintFeatureScores },
  { driver: driverB, winProbability: '0.42000', podiumProbability: null, preQualiProbability: null, predictedPosition: 2, gridPosition: 2, features: sprintFeatureScores },
];

export const sprintPredictionResponse: SprintPredictionResponse = {
  race: sprintRace, predictedWinner: driver, computedAt: '2025-11-07T20:00:00.000Z',
  modelVersion: 'sprint-v3', featureInfo: gpFeatureInfo, drivers: sprintDriverPredictions,
};

const sprintResults: SprintResult[] = [
  {
    id: 1, raceId: 2, driverId: 10, finishPosition: 1, gridPosition: 1, points: '8',
    status: 'Finished', fastestLap: true,
    sq1TimeMs: 70200, sq2TimeMs: 69800, sq3TimeMs: 69500,
    sqSector1Ms: 23000, sqSector2Ms: 23200, sqSector3Ms: 23300, sqSpeedSt: '320.5', driver,
  },
  {
    id: 2, raceId: 2, driverId: 11, finishPosition: 2, gridPosition: 2, points: '7',
    status: 'Finished', fastestLap: false,
    sq1TimeMs: 70400, sq2TimeMs: 70000, sq3TimeMs: 69700,
    sqSector1Ms: 23100, sqSector2Ms: 23300, sqSector3Ms: 23300, sqSpeedSt: '319.0', driver: driverB,
  },
];

export const sprintDetailResponse: SprintDetailResponse = {
  race: sprintRace,
  prediction: sprintPredictionResponse,
  results: sprintResults,
  laps: [],
};

// The API now normalises the sprint's SQ grid, so the fixture carries the same shape as a GP sheet.
const sprintQualifyingResults: QualifyingResult[] = sprintResults.map((r) => ({
  id: r.id, driverId: r.driverId, gridPosition: r.gridPosition,
  q1TimeMs: r.sq1TimeMs, q2TimeMs: r.sq2TimeMs, q3TimeMs: r.sq3TimeMs,
  sector1Ms: r.sqSector1Ms, sector2Ms: r.sqSector2Ms, sector3Ms: r.sqSector3Ms,
  speedSt: r.sqSpeedSt, driver: r.driver,
}));

export const sprintWeekendRaceDetailResponse: RaceDetailResponse = {
  race: { ...sprintRace, status: 'completed' },
  results: raceResults.map((r) => ({ ...r, raceId: 2 })),
  qualifying: qualifyingResults.map((q) => ({ ...q, raceId: 2 })),
  laps: [],
};

export const sprintRaceControlMessages: RaceControlMessage[] = [
  {
    id: 3, raceId: 2, date: '2025-11-08T14:03:00.000Z', category: 'Flag',
    flag: 'DOUBLE YELLOW', lapNumber: 2, driverNumber: null, scope: 'Sector', sector: 1,
    message: 'DOUBLE YELLOW IN TRACK SECTOR 1',
  },
];

export const raceStrategyResponse: StrategyResponse = {
  source: 'openf1',
  drivers: [
    {
      driver, finishPosition: 1,
      stints: [
        { stintNumber: 1, compound: 'MEDIUM', lapStart: 1, lapEnd: 20, tyreAgeAtStart: 0 },
        { stintNumber: 2, compound: 'HARD', lapStart: 21, lapEnd: 53, tyreAgeAtStart: 0 },
      ],
      pitStops: [{ lapNumber: 20, pitLaneMs: 22340, stationaryMs: 2300 }],
    },
    {
      driver: driverB, finishPosition: 2,
      stints: [{ stintNumber: 1, compound: 'HARD', lapStart: 1, lapEnd: 53, tyreAgeAtStart: 3 }],
      pitStops: [],
    },
  ],
};

export const raceStrategyInsightsResponse: StrategyInsightsResponse = {
  degradation: [
    {
      team, compound: 'MEDIUM', msPerLap: 84, laps: 18, stints: 1,
      points: [{ tyreAge: 2, lossMs: 170 }, { tyreAge: 5, lossMs: 420 }, { tyreAge: 8, lossMs: 680 }],
    },
    {
      team, compound: 'HARD', msPerLap: 61, laps: 31, stints: 1,
      points: [{ tyreAge: 2, lossMs: 120 }, { tyreAge: 11, lossMs: 650 }, { tyreAge: 20, lossMs: 1230 }],
    },
    {
      team: teamB, compound: 'HARD', msPerLap: 73, laps: 49, stints: 1,
      points: [{ tyreAge: 5, lossMs: 360 }, { tyreAge: 20, lossMs: 1460 }, { tyreAge: 35, lossMs: 2550 }],
    },
  ],
  pitBattles: [
    { attackerId: 10, defenderId: 11, attackerLap: 20, defenderLap: 23, gapBeforeMs: 1400, gapAfterMs: -2100, outcome: 'undercut' },
    { attackerId: 11, defenderId: 10, attackerLap: 38, defenderLap: 40, gapBeforeMs: 900, gapAfterMs: 600, outcome: 'sc-assisted' },
  ],
};

export const longRunRows: LongRunRow[] = [
  { driver: driverB, compound: 'MEDIUM', sessionType: 'FP2', medianLapMs: 84120, stintLength: 9, deltaToFastestMs: 0 },
  { driver, compound: 'HARD', sessionType: 'FP2', medianLapMs: 84350, stintLength: 11, deltaToFastestMs: 230 },
];

// Sprint weekends have no FP2: the same long-run feed is built from FP1.
export const sprintLongRunRows: LongRunRow[] = [
  { driver: driverB, compound: 'MEDIUM', sessionType: 'FP1', medianLapMs: 84600, stintLength: 8, deltaToFastestMs: 0 },
  { driver, compound: 'SOFT', sessionType: 'FP1', medianLapMs: 84850, stintLength: 7, deltaToFastestMs: 250 },
];

export const pitCrewRankings: PitCrewRanking[] = [
  { team: teamB, stops: 41, medianStationaryMs: 2310, fastestStationaryMs: 1980 },
  { team, stops: 38, medianStationaryMs: 2450, fastestStationaryMs: 2040 },
];

export const teamStandingsResponse: TeamStanding[] = [{ team, stats: teamSeasonStats }];

export const race2026DetailResponse: RaceDetailResponse = {
  race: { ...race, id: 3, roundNumber: 3, name: 'Japanese Grand Prix', raceDate: '2026-03-29', raceDateUtc: '2026-03-29T05:00:00.000Z' },
  // LEC qualified 2nd but took a 10-place grid drop.
  results: raceResults.map((r) => ({ ...r, raceId: 3, gridPosition: r.driverId === 11 ? 12 : r.gridPosition })),
  qualifying: qualifyingResults,
  laps: [],
};

// 2026 with five grands prix left: VER 350 vs LEC 210, a 140-point gap LEC can no longer close.
export const races2026: Race[] = [
  { ...race, id: 30, roundNumber: 19, status: 'completed' },
  ...[20, 21, 22, 23, 24].map((round) => ({ ...race, id: 10 + round, roundNumber: round, status: 'scheduled' as const })),
];

// 2025 with ten rounds left (one a sprint weekend): LEC, 140 behind, can still catch VER, so the what-if shows.
export const races2025: Race[] = [
  { ...race, id: 50, roundNumber: 14, status: 'completed' },
  ...[15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map((round) => ({
    ...race, id: 50 + round, roundNumber: round, name: `Round ${round} Grand Prix`, status: 'scheduled' as const, hasSprint: round === 15,
  })),
];

// The last completed 2026 race: LEC beat VER from pole, matching lastRaceRecap.
export const lastRaceDetailResponse: RaceDetailResponse = {
  race: races2026[0],
  results: [
    { ...raceResults[1], raceId: 30, finishPosition: 1, gridPosition: 1, fastestLap: true },
    { ...raceResults[0], raceId: 30, finishPosition: 2, gridPosition: 2, fastestLap: false },
  ],
  qualifying: [
    { ...qualifyingResults[1], gridPosition: 1 },
    { ...qualifyingResults[0], gridPosition: 2 },
  ],
  laps: [],
};

export const titleOddsResponse: TitleOddsResponse = {
  afterRound: 19,
  drivers: [
    { driver, titleProbability: 1, expectedPoints: 452.3, pointsP10: 420, pointsP90: 475, finishes: [9, 4, 2] },
    { driver: driverB, titleProbability: 0, expectedPoints: 268.1, pointsP10: 240, pointsP90: 300, finishes: [3, 5, 4] },
  ],
  teams: [
    { team, titleProbability: 0.81, expectedPoints: 690, pointsP10: 650, pointsP90: 720 },
    { team: teamB, titleProbability: 0.19, expectedPoints: 640, pointsP10: 600, pointsP90: 680 },
  ],
  history: [
    { afterRound: 18, driverId: 10, titleProbability: 0.93 },
    { afterRound: 18, driverId: 11, titleProbability: 0.07 },
    { afterRound: 19, driverId: 10, titleProbability: 1 },
    { afterRound: 19, driverId: 11, titleProbability: 0 },
  ],
};

export const racecraftRows: RacecraftRow[] = [
  { driver: driverB, made: 41, suffered: 22, net: 19 },
  { driver, made: 30, suffered: 18, net: 12 },
];

export const teammateBattle: TeammateBattle = {
  teammate: { ...driverB, fullName: 'Yuki Tsunoda', code: 'TSU' },
  sharedRaces: 16,
  qualifying: { driver: 14, teammate: 2 },
  race: { driver: 12, teammate: 1 },
  points: { driver: 350, teammate: 48 },
  medianQualiGapMs: -214,
  races: [
    {
      raceId: 40, roundNumber: 1, raceName: 'Australian Grand Prix', qualiGapMs: -312,
      driver: { qualiPosition: 1, finishPosition: 1, status: 'Finished', points: 25 },
      teammate: { qualiPosition: 5, finishPosition: 4, status: 'Finished', points: 12 },
    },
    {
      raceId: 41, roundNumber: 2, raceName: 'Chinese Grand Prix', qualiGapMs: 80,
      driver: { qualiPosition: 2, finishPosition: null, status: 'Retired', points: 0 },
      teammate: { qualiPosition: 1, finishPosition: 3, status: 'Finished', points: 15 },
    },
  ],
};

export const raceStoryResponse: RaceStoryResponse = {
  drivers: [
    { driver, finishPosition: 1, positions: [2, 1, 1, 1], gapsMs: [800, 0, 0, 0], intervalsMs: [800, null, null, null], lapsDown: [0, 0, 0, 0] },
    { driver: driverB, finishPosition: 2, positions: [1, 2, 2, 2], gapsMs: [0, 600, 900, 1400], intervalsMs: [null, 600, 900, 1400], lapsDown: [0, 0, 0, 0] },
    // VER's team-mate: same team colour, so the charts must tell the two lines apart another way.
    {
      driver: { ...driver, id: 12, driverNumber: 22, code: 'TSU', firstName: 'Yuki', lastName: 'Tsunoda', fullName: 'Yuki Tsunoda' },
      finishPosition: 3, positions: [3, 3, 3, 3], gapsMs: [1500, 1700, 2100, 2600], intervalsMs: [700, 1100, 1200, 1200], lapsDown: [0, 0, 0, 0],
    },
  ],
  battles: [{ chaser: driverB, leader: driver, lapStart: 2, lapEnd: 4, minGapMs: 600 }],
  weather: {
    minuteOffsets: [0, 1, 2, 3, 4],
    airTempC: [24, 24, 23.5, 23, 23],
    trackTempC: [38, 37.2, 34, 31.5, 30],
    rainfall: [false, false, true, true, false],
  },
};

// 26 points = 25 mini-sectors. VER alternates 1.00 s / 1.10 s per segment against LEC's steady
// 1.05 s, so VER takes the 13 even-numbered segments.
function fixtureLap(segmentMs: (k: number) => number, topSpeed: number): LapTelemetrySamples {
  const points = Array.from({ length: 26 }, (_, i) => i);
  const timeMs = points.map((i) => Array.from({ length: i }, (_, k) => segmentMs(k)).reduce((a, b) => a + b, 0));
  return {
    distanceM: points.map((i) => i * 200), timeMs,
    speed: points.map((i) => topSpeed - (i % 5) * 40), throttle: points.map((i) => (i % 5 === 4 ? 0 : 100)),
    brake: points.map((i) => (i % 5 === 4 ? 100 : 0)), gear: points.map(() => 7),
    x: points.map((i) => Math.round(1000 * Math.cos((2 * Math.PI * i) / 25))),
    y: points.map((i) => Math.round(600 * Math.sin((2 * Math.PI * i) / 25))),
  };
}

export const circuitTelemetry: CircuitTelemetry = {
  raceId: 1, year: 2025, raceName: 'Italian Grand Prix', driver, lapTimeMs: 78_792, isPoleLap: true,
  profile: { fullThrottlePct: 81, longestFullThrottleM: 1120, topSpeedKph: 345, brakingZones: 6, corners: { low: 2, medium: 4, high: 3 } },
  trace: { distanceM: [0, 50, 100, 150], speed: [320, 340, 150, 280], throttle: [100, 100, 0, 100], brake: [0, 0, 100, 0] },
};

export const telemetryResponse: TelemetryResponse = {
  session: 'Q',
  drivers: [{ driver, lapTimeMs: 26_250 }, { driver: driverB, lapTimeMs: 26_250 }],
  laps: [
    { driver, lapNumber: 12, lapTimeMs: 26_250, samples: fixtureLap((k) => (k % 2 === 0 ? 1_000 : 1_100), 330) },
    { driver: driverB, lapNumber: 14, lapTimeMs: 26_250, samples: fixtureLap(() => 1_050, 325) },
  ],
};

const leader = (f1dbId: string, name: string, value: number, nationality: string | null = null, coreId: number | null = null, active = false) => ({
  f1dbId, name, value, nationality, coreId, active,
});
const hamilton = (value: number) => leader('lewis-hamilton', 'Lewis Hamilton', value, 'united-kingdom');
const verstappen = (value: number) => leader('max-verstappen', 'Max Verstappen', value, 'netherlands', 10, true);
const schumacher = (value: number) => leader('michael-schumacher', 'Michael Schumacher', value, 'germany', 20);
export const historyRecords: HistoryRecords = {
  drivers: {
    wins: [hamilton(106), schumacher(91), verstappen(72)],
    championships: [hamilton(7), schumacher(7), verstappen(4)],
    poles: [hamilton(104), verstappen(49)],
    podiums: [hamilton(202), verstappen(135)],
    starts: [leader('fernando-alonso', 'Fernando Alonso', 425, 'spain'), hamilton(380)],
  },
  constructors: {
    wins: [leader('ferrari', 'Ferrari', 250, 'italy')],
    championships: [leader('ferrari', 'Ferrari', 16, 'italy')],
    poles: [leader('ferrari', 'Ferrari', 254, 'italy')],
  },
  rates: {
    winRate: [leader('juan-manuel-fangio', 'Juan Manuel Fangio', 0.4706, 'argentina')],
    poleRate: [leader('juan-manuel-fangio', 'Juan Manuel Fangio', 0.5686, 'argentina')],
    podiumRate: [leader('juan-manuel-fangio', 'Juan Manuel Fangio', 0.6863, 'argentina')],
  },
  rateMinStarts: 50,
  chases: [{ stat: 'wins', record: hamilton(106), chaser: verstappen(72) }],
};

const milestone = (f1dbId: string, name: string, days: number, raceName: string, nationality: string, coreId: number | null = null) => ({
  f1dbId, name, days, raceName, nationality, coreId, active: coreId === 10,
});
export const historyMilestones: HistoryMilestones = {
  youngestWinner: [milestone('max-verstappen', 'Max Verstappen', 6802, 'Formula 1 Gran Premio de España Pirelli 2016', 'netherlands', 10)],
  youngestPole: [milestone('sebastian-vettel', 'Sebastian Vettel', 7744, 'Gran Premio d\'Italia 2008', 'germany')],
  youngestPodium: [milestone('max-verstappen', 'Max Verstappen', 6802, 'Formula 1 Gran Premio de España Pirelli 2016', 'netherlands', 10)],
  youngestStarter: [milestone('max-verstappen', 'Max Verstappen', 6375, '2015 Formula 1 Rolex Australian Grand Prix', 'netherlands', 10)],
  oldestFirstWin: [milestone('luigi-fagioli', 'Luigi Fagioli', 19379, 'Grand Prix de France 1951', 'italy')],
  longestWaitForWin: [milestone('sergio-perez', 'Sergio Pérez', 3542, 'Formula 1 Rolex Sakhir Grand Prix 2020', 'mexico')],
  youngestChampion: [milestone('max-verstappen', 'Max Verstappen', 8839, '2021 season', 'netherlands', 10)],
  oldestChampion: [milestone('juan-manuel-fangio', 'Juan Manuel Fangio', 16878, '1957 season', 'argentina')],
};

export const constructorLineages: ConstructorLineage[] = [{
  f1dbId: 'red-bull', name: 'Red Bull', coreTeam: { id: 1, teamKey: 'red_bull' }, active: true,
  members: [
    { f1dbId: 'stewart', name: 'Stewart', yearFrom: 1997, yearTo: 1999, raceWins: 1, championships: 0, coreId: null },
    { f1dbId: 'jaguar', name: 'Jaguar', yearFrom: 2000, yearTo: 2004, raceWins: 0, championships: 0, coreId: 5 },
    { f1dbId: 'red-bull', name: 'Red Bull', yearFrom: 2005, yearTo: null, raceWins: 130, championships: 6, coreId: 1 },
  ],
}];

export const driverHistory: DriverHistory = {
  f1dbId: 'max-verstappen', name: 'Max Verstappen', dateOfBirth: '1997-09-30', nationality: 'netherlands',
  championships: 4, raceStarts: 249, raceWins: 72, podiums: 135, polePositions: 49, fastestLaps: 38,
  careerPoints: 3632.5, sprintWins: 13, grandSlams: 6,
  firstRaceDate: '2015-03-15', firstRaceName: '2015 Formula 1 Rolex Australian Grand Prix',
  firstWinDate: '2016-05-15', firstWinName: 'Formula 1 Gran Premio de España Pirelli 2016',
  firstPodiumDate: '2016-05-15', firstPodiumName: 'Formula 1 Gran Premio de España Pirelli 2016',
  firstPoleDate: '2019-08-04', firstPoleName: 'Formula 1 Rolex Magyar Nagydíj 2019',
};

export const teamHistory: TeamHistory = {
  constructor: { f1dbId: 'red-bull', name: 'Red Bull', championships: 6, raceStarts: 400, raceWins: 130, podiums: 290, polePositions: 110 },
  seasons: [{ year: 2026, chassis: 'RB22', engine: 'Red Bull Ford' }, { year: 2025, chassis: 'RB21', engine: 'Honda RBPT' }],
};

export const lastRaceRecap: RaceRecap = {
  winner: driverB,
  predictedWinner: driver,
  predictionHit: false,
  fastestStop: { driver: driverB, stationaryMs: 1_980 },
  topBattle: { chaser: driver, leader: driverB, lapStart: 41, lapEnd: 53, minGapMs: 280 },
};

// Echoes the requested date so the page can be driven to any day; 12-25 exercises the nearest-date fallback.
export function onThisDay(requested: string): OnThisDay {
  return {
    requested,
    date: requested === '12-25' ? '12-13' : requested,
    races: [{ raceId: 1, year: 2019, name: 'Italian Grand Prix', winner: driverB }],
  };
}

export const homeResponse: HomeResponse = {
  year: 2026,
  seasons,
  races: races2026,
  nextRace: predictionResponse.race,
  lastRace: races2026[0],
  prediction: predictionResponse,
  preQuali: null,
  drivers: driverStandingsResponse,
  teams: teamStandingsResponse,
  titleOdds: titleOddsResponse,
  history: predictionHistory2026,
  recap: lastRaceRecap,
  detail: lastRaceDetailResponse,
};


const quietEvents: RacePageEvents = {
  raceControlMessages: [], overtakes: [], teamRadio: [], strategy: null, insights: null,
};

function trimPrediction(prediction: PredictionResponse | SprintPredictionResponse | null): RacePagePrediction | null {
  if (!prediction) return null;
  return {
    predictedWinner: prediction.predictedWinner,
    drivers: prediction.drivers.map(({ driver: d, winProbability, predictedPosition }) => ({
      driver: d, winProbability, predictedPosition,
    })),
  };
}

// Keyed "<raceId>:<session>": the race page reads one of these instead of eight endpoints.
export const racePageFixtures: Record<string, RacePageResponse> = {
  '1:race': {
    session: 'race', race: raceDetailResponse.race, results: raceDetailResponse.results,
    qualifying: raceDetailResponse.qualifying, laps: raceDetailResponse.laps,
    prediction: trimPrediction(predictionResponse), longRuns: longRunRows,
    events: {
      raceControlMessages, overtakes: raceOvertakes, teamRadio: teamRadioClips,
      strategy: raceStrategyResponse, insights: raceStrategyInsightsResponse,
    },
    circuitHistory: circuitDetailResponse.history,
  },
  '2:race': {
    session: 'race', race: sprintWeekendRaceDetailResponse.race, results: sprintWeekendRaceDetailResponse.results,
    qualifying: sprintWeekendRaceDetailResponse.qualifying, laps: sprintWeekendRaceDetailResponse.laps,
    prediction: null, longRuns: sprintLongRunRows, events: quietEvents, circuitHistory: circuitDetailResponse.history,
  },
  '3:race': {
    session: 'race', race: race2026DetailResponse.race, results: race2026DetailResponse.results,
    qualifying: race2026DetailResponse.qualifying, laps: race2026DetailResponse.laps,
    prediction: null, longRuns: [], events: quietEvents, circuitHistory: circuitDetailResponse.history,
  },
  '30:race': {
    session: 'race', race: lastRaceDetailResponse.race, results: lastRaceDetailResponse.results,
    qualifying: lastRaceDetailResponse.qualifying, laps: lastRaceDetailResponse.laps,
    prediction: null, longRuns: [], events: quietEvents, circuitHistory: circuitDetailResponse.history,
  },
  '40:race': {
    session: 'race',
    race: {
      ...race, id: 40, roundNumber: 1, name: 'Future Grand Prix', status: 'scheduled',
      raceDate: '2030-03-01', raceDateUtc: '2030-03-01T15:00:00.000Z', qualifyingDate: '2030-02-28T15:00:00.000Z',
    },
    results: [], qualifying: [], laps: [], prediction: null, longRuns: [], events: quietEvents,
    circuitHistory: circuitDetailResponse.history,
  },
  '41:race': {
    session: 'race',
    race: {
      ...race, id: 41, roundNumber: 2, name: 'Delayed Grand Prix', status: 'scheduled',
      raceDate: '2020-03-01', raceDateUtc: '2020-03-01T15:00:00.000Z',
    },
    results: [], qualifying: [], laps: [], prediction: null, longRuns: [], events: quietEvents,
    circuitHistory: circuitDetailResponse.history,
  },
  '42:race': {
    session: 'race',
    race: {
      ...race, id: 42, roundNumber: 3, name: 'Cancelled Grand Prix', status: 'cancelled',
      raceDate: '2020-03-15', raceDateUtc: '2020-03-15T13:00:00.000Z',
    },
    results: [], qualifying: [], laps: [], prediction: null, longRuns: [], events: quietEvents,
    circuitHistory: circuitDetailResponse.history,
  },
  '2:sprint': {
    session: 'sprint', race: sprintDetailResponse.race, results: sprintDetailResponse.results,
    qualifying: sprintQualifyingResults, laps: sprintDetailResponse.laps, prediction: trimPrediction(sprintDetailResponse.prediction),
    longRuns: [], events: { ...quietEvents, raceControlMessages: sprintRaceControlMessages },
    circuitHistory: circuitDetailResponse.history,
  },
};

export const sitemapResponse: SitemapResponse = {
  races: [
    { id: 30, raceDate: '2026-12-06', hasSprint: false, status: 'completed' },
    { id: 2, raceDate: '2025-09-07', hasSprint: true, status: 'completed' },
    { id: 1, raceDate: '2025-09-07', hasSprint: false, status: 'completed' },
    { id: 41, raceDate: '2020-03-01', hasSprint: false, status: 'scheduled' },
  ],
  drivers: [{ id: 10 }, { id: 11 }],
  teams: [{ id: 1 }, { id: 2 }],
  circuits: [{ circuitKey: 'monza' }],
  predictions: [{ raceId: 30 }],
  sprintPredictions: [{ raceId: 2 }],
  historyDrivers: [{ f1dbId: 'max-verstappen' }, { f1dbId: 'juan-manuel-fangio' }],
  historyConstructors: [{ f1dbId: 'red-bull' }],
};

export const historyDriverProfile: HistoryDriverProfile = {
  f1dbId: 'max-verstappen', name: 'Max Verstappen', abbreviation: 'VER',
  dateOfBirth: '1997-09-30', dateOfDeath: null, nationality: 'netherlands',
  championships: 4, raceStarts: 230, raceWins: 72, podiums: 120, polePositions: 49,
  fastestLaps: 35, careerPoints: 3200, sprintWins: 12, grandSlams: 2,
  firstRaceDate: '2015-03-15', firstRaceName: 'Australian GP',
  firstWinDate: '2016-05-15', firstWinName: 'Spanish GP',
  firstPodiumDate: '2015-09-20', firstPodiumName: 'Singapore GP',
  firstPoleDate: '2018-05-26', firstPoleName: 'Monaco GP',
  firstChampionshipDate: '2021-12-12', firstChampionshipName: '2021 season',
  core: { id: 10, year: 2025 },
  seasons: [{ year: 2025, driverId: 10, teamId: 1, teamName: 'Red Bull Racing', teamKey: 'red_bull_racing' }],
};

export const historyDriverLegacy: HistoryDriverProfile = {
  ...historyDriverProfile,
  f1dbId: 'one-race-wonder', name: 'One Race Wonder', abbreviation: null,
  dateOfBirth: null, nationality: null, championships: 0, raceStarts: 1, raceWins: 0,
  podiums: 0, polePositions: 0, fastestLaps: 0, careerPoints: 0,
  firstRaceDate: '1950-05-13', firstRaceName: 'British GP', firstWinDate: null, firstWinName: null,
  firstPodiumDate: null, firstPodiumName: null, firstPoleDate: null, firstPoleName: null,
  firstChampionshipDate: null, firstChampionshipName: null,
  core: null, seasons: [],
};

export const historyConstructorProfile: HistoryConstructorProfile = {
  f1dbId: 'red-bull', name: 'Red Bull', fullName: 'Red Bull Racing', country: 'Austria',
  championships: 6, raceStarts: 400, raceWins: 130, podiums: 290, polePositions: 110,
  fastestLaps: 95, careerPoints: 6800,
  core: { id: 1, teamKey: 'red_bull_racing' },
  seasons: [{ year: 2026, chassis: 'RB22', engine: 'Red Bull Ford' }],
  lineage: [
    { f1dbId: 'stewart', name: 'Stewart', yearFrom: 1997, yearTo: 1999, raceWins: 1, championships: 0 },
    { f1dbId: 'jaguar', name: 'Jaguar', yearFrom: 2000, yearTo: 2004, raceWins: 0, championships: 0 },
    { f1dbId: 'red-bull', name: 'Red Bull', yearFrom: 2005, yearTo: null, raceWins: 130, championships: 6 },
  ],
};
