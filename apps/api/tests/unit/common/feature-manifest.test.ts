import { describe, expect, test } from 'bun:test';
import featureWeights from '../../../../../docs/feature-weights.json';
import models from '../../../../../docs/models.json';
import {
  GP_FEATURE_MANIFEST, MODEL_FEATURE_SPECS, featureInfo, featureInfoFor, mapGpFeatures,
} from '../../../src/common/feature-manifest';
import { storedGpFeatures } from '../../support/factories/driverPredictionFeatures.factory';

const legacyFeatures = (() => {
  const { team_race_pace: _dropped, ...legacy } = storedGpFeatures();
  return legacy;
})();

describe('mapGpFeatures', () => {
  test('renames the stored snake_case features to the API keys, value and contribution intact', () => {
    const out = mapGpFeatures('weighted-v4', storedGpFeatures({ quali_pace: { value: -0.25, contribution: 0.1 } }));

    expect(Object.keys(out)).toEqual(GP_FEATURE_MANIFEST.map((e) => e.key));
    expect(out.qualiPace).toEqual({ value: -0.25, contribution: 0.1 });
  });

  test('a modern row missing a manifest feature fails instead of reading as zero', () => {
    const { team_race_pace: _dropped, ...partial } = storedGpFeatures();

    expect(() => mapGpFeatures('weighted-v4', partial)).toThrow('team_race_pace');
  });

  test('a legacy row maps its six features without demanding team race pace', () => {
    const out = mapGpFeatures('weighted-legacy-v1', legacyFeatures);

    expect(Object.keys(out)).toEqual([
      'grid', 'qualiPace', 'teamQualiPace', 'driverPoints', 'teammateEdge', 'gridProcessional',
    ]);
    expect(out.teamRacePace).toBeUndefined();
  });

  test('an unknown model version fails instead of guessing a feature list', () => {
    expect(() => mapGpFeatures('weighted-v9', storedGpFeatures())).toThrow('weighted-v9');
  });
});

describe('featureInfo', () => {
  test('falls back to the full label where no short one is set', () => {
    const [grid, quali] = featureInfo(GP_FEATURE_MANIFEST);

    expect(grid).toEqual({ key: 'grid', label: 'Grid Slot', shortLabel: 'Grid Slot', importance: 20 });
    expect(quali.shortLabel).toBe('Quali Pace');
  });
});

describe('featureInfoFor', () => {
  test('serves only the legacy features and leaves the weights out', () => {
    const info = featureInfoFor('weighted-legacy-v1');

    expect(info.map((f) => f.key)).toEqual([
      'grid', 'qualiPace', 'teamQualiPace', 'driverPoints', 'teammateEdge', 'gridProcessional',
    ]);
    expect(info.every((f) => f.importance === 0)).toBe(true);
  });

  test('serves the modern seven for weighted-v4', () => {
    expect(featureInfoFor('weighted-v4').map((f) => f.key)).toEqual(GP_FEATURE_MANIFEST.map((e) => e.key));
  });
});

describe('docs/models.json (cross-language drift check)', () => {
  test('every model version matches the shared catalog', () => {
    expect(MODEL_FEATURE_SPECS).toEqual(models);
  });
});

describe('docs/feature-weights.json (cross-language drift check)', () => {
  test('GP manifest names, order, labels and importances match the shared fixture', () => {
    expect(GP_FEATURE_MANIFEST.map((e) => [e.name, e.label, e.importance])).toEqual(
      Object.entries(featureWeights.gp).map(([name, { label, importance }]) => [name, label, importance]),
    );
  });
});
