import type { FeatureInfo, GpFeatureKey, GpFeatures, StoredGpFeatures } from './types';

// One feature as a Prediction's page shows it. Labels, importances and order are checked against
// docs/feature-weights.json, the copy data-engine's fit writes and tests.
interface ManifestEntry<TKey extends string> {
  key: TKey;
  label: string;
  shortLabel?: string;
  importance: number;
}

// BEGIN GENERATED: tools/feature-manifest (run `bun run tools:manifest` after editing docs/feature-weights.json or docs/models.json)

// weighted-v4, and sprint-v3 (the same weights on the sprint grid): `name` is the key data-engine stores
// (gp_features_v4.GP_V4_FEATURES).
export const GP_FEATURE_MANIFEST: (ManifestEntry<GpFeatureKey> & { name: string })[] = [
  { key: 'grid', name: 'grid', label: 'Grid Slot', importance: 20 },
  { key: 'qualiPace', name: 'quali_pace', label: 'Qualifying Pace', shortLabel: 'Quali Pace', importance: 11 },
  { key: 'teamQualiPace', name: 'team_quali_pace', label: 'Team Qualifying Pace', shortLabel: 'Team Quali', importance: 12 },
  { key: 'driverPoints', name: 'driver_points', label: 'Driver Form', importance: 18 },
  { key: 'teammateEdge', name: 'teammate_edge', label: 'Teammate Edge', importance: 4 },
  { key: 'gridProcessional', name: 'grid_processional', label: 'Grid × Hard-to-Pass Track', shortLabel: 'Grid × Track', importance: 17 },
  { key: 'teamRacePace', name: 'team_race_pace', label: 'Team Race Pace', shortLabel: 'Race Pace', importance: 18 },
];

export interface ModelFeatureSpec {
  features: readonly string[];
  legacy: boolean;
}

// Every model version's feature set, mirrored in docs/models.json (the fixture Python and this file
// both test against). A legacy row stores six features, not seven: the API must not demand the missing one.
export const MODEL_FEATURE_SPECS: Record<string, ModelFeatureSpec> = {
  'weighted-v4': {
    features: ['grid', 'quali_pace', 'team_quali_pace', 'driver_points', 'teammate_edge', 'grid_processional', 'team_race_pace'],
    legacy: false,
  },
  'weighted-legacy-v1': {
    features: ['grid', 'quali_pace', 'team_quali_pace', 'driver_points', 'teammate_edge', 'grid_processional'],
    legacy: true,
  },
  'sprint-v3': {
    features: ['grid', 'quali_pace', 'team_quali_pace', 'driver_points', 'teammate_edge', 'grid_processional', 'team_race_pace'],
    legacy: false,
  },
  'pre-quali-v1': {
    features: ['driver_points', 'team_race_pace', 'team_quali_pace', 'teammate_edge'],
    legacy: false,
  },
  'pre-season-v1': {
    features: ['driver_points', 'team_race_pace', 'team_quali_pace', 'teammate_edge'],
    legacy: false,
  },
};

// END GENERATED

export const CURRENT_MODEL_VERSIONS = { gp: 'weighted-v4', sprint: 'sprint-v3' } as const;

const MANIFEST_BY_NAME = new Map(GP_FEATURE_MANIFEST.map((entry) => [entry.name, entry]));

export function featureInfo<TKey extends string>(manifest: ManifestEntry<TKey>[]): FeatureInfo<TKey>[] {
  return manifest.map(({ key, label, shortLabel, importance }) => ({ key, label, shortLabel: shortLabel ?? label, importance }));
}

// The features a version actually stores, in its own order. The legacy fit is per Season and not
// committed, so its importances are left at zero: the page hides the weights and What-If for it.
export function featureInfoFor(version: string): FeatureInfo<GpFeatureKey>[] {
  const spec = MODEL_FEATURE_SPECS[version];
  if (!spec) throw new Error(`No feature spec for model ${version}`);
  return spec.features.map((name) => {
    const entry = MANIFEST_BY_NAME.get(name);
    if (!entry) throw new Error(`No manifest entry for feature "${name}" (model ${version})`);
    return {
      key: entry.key,
      label: entry.label,
      shortLabel: entry.shortLabel ?? entry.label,
      importance: spec.legacy ? 0 : entry.importance,
    };
  });
}

// A row missing a feature this version stores was written by a different model: failing beats showing
// that feature as a silent zero. A legacy row is expected to miss team_race_pace.
export function mapGpFeatures(version: string, stored: StoredGpFeatures): GpFeatures {
  const spec = MODEL_FEATURE_SPECS[version];
  if (!spec) throw new Error(`No feature spec for model ${version}`);
  const out: GpFeatures = {};
  for (const name of spec.features) {
    const term = stored[name];
    if (!term) throw new Error(`Feature row has no "${name}" for ${version}`);
    const entry = MANIFEST_BY_NAME.get(name);
    if (!entry) throw new Error(`No manifest entry for feature "${name}" (model ${version})`);
    out[entry.key] = { value: term.value, contribution: term.contribution };
  }
  return out;
}
