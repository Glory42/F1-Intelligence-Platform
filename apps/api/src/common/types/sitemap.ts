export type SitemapRace = {
  id: number;
  raceDate: string;
  hasSprint: boolean;
  status: string;
};

export type SitemapResponse = {
  races: SitemapRace[];
  drivers: { id: number }[];
  teams: { id: number }[];
  circuits: { circuitKey: string }[];
  predictions: { raceId: number }[];
  sprintPredictions: { raceId: number }[];
  historyDrivers: { f1dbId: string }[];
  historyConstructors: { f1dbId: string }[];
};
