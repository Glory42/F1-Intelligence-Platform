import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const WEIGHTS_PATH = join(REPO_ROOT, 'docs/feature-weights.json');
const MODELS_PATH = join(REPO_ROOT, 'docs/models.json');
const MANIFEST_PATH = join(REPO_ROOT, 'apps/api/src/common/feature-manifest.ts');
const BEGIN = '// BEGIN GENERATED: tools/feature-manifest';
const END = '// END GENERATED';

// Display-only overrides that the shared weights fixture does not carry.
const SHORT_LABELS: Record<string, string> = {
  quali_pace: 'Quali Pace',
  team_quali_pace: 'Team Quali',
  grid_processional: 'Grid × Track',
  team_race_pace: 'Race Pace',
};

interface WeightEntry {
  importance: number;
  label: string;
}

interface ModelSpec {
  features: string[];
  legacy: boolean;
}

const weights = JSON.parse(readFileSync(WEIGHTS_PATH, 'utf8')) as { gp: Record<string, WeightEntry> };
const models = JSON.parse(readFileSync(MODELS_PATH, 'utf8')) as Record<string, ModelSpec>;

const camelCase = (name: string): string => name.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase());
const quote = (value: string): string => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

const manifestEntries = Object.entries(weights.gp).map(([name, entry]) => {
  const fields = [
    `key: ${quote(camelCase(name))}`,
    `name: ${quote(name)}`,
    `label: ${quote(entry.label)}`,
  ];
  const shortLabel = SHORT_LABELS[name];
  if (shortLabel) fields.push(`shortLabel: ${quote(shortLabel)}`);
  fields.push(`importance: ${entry.importance}`);
  return `  { ${fields.join(', ')} },`;
});

const modelEntries = Object.entries(models).map(([version, spec]) => [
  `  ${quote(version)}: {`,
  `    features: [${spec.features.map(quote).join(', ')}],`,
  `    legacy: ${spec.legacy},`,
  '  },',
].join('\n'));

const block = [
  `${BEGIN} (run \`bun run tools:manifest\` after editing docs/feature-weights.json or docs/models.json)`,
  '',
  '// weighted-v4, and sprint-v3 (the same weights on the sprint grid): `name` is the key data-engine stores',
  '// (gp_features_v4.GP_V4_FEATURES).',
  'export const GP_FEATURE_MANIFEST: (ManifestEntry<GpFeatureKey> & { name: string })[] = [',
  ...manifestEntries,
  '];',
  '',
  'export interface ModelFeatureSpec {',
  '  features: readonly string[];',
  '  legacy: boolean;',
  '}',
  '',
  '// Every model version\'s feature set, mirrored in docs/models.json (the fixture Python and this file',
  '// both test against). A legacy row stores six features, not seven: the API must not demand the missing one.',
  'export const MODEL_FEATURE_SPECS: Record<string, ModelFeatureSpec> = {',
  ...modelEntries,
  '};',
  '',
  END,
].join('\n');

const source = readFileSync(MANIFEST_PATH, 'utf8');
const begin = source.indexOf(BEGIN);
const end = source.indexOf(END);
if (begin === -1 || end === -1 || end < begin) {
  console.error('feature-manifest: generated markers are missing from the manifest file');
  process.exit(2);
}

const actual = source.slice(begin, end + END.length);
const check = process.argv.includes('--check');

if (check) {
  if (actual !== block) {
    console.error('feature-manifest: manifest data is stale. Run `bun run tools:manifest` and commit the result.');
    process.exit(1);
  }
  console.log('feature-manifest: data matches docs/feature-weights.json and docs/models.json');
  process.exit(0);
}

writeFileSync(MANIFEST_PATH, source.slice(0, begin) + block + source.slice(end + END.length));
console.log(`feature-manifest: wrote ${manifestEntries.length} GP features and ${modelEntries.length} model specs`);
