import { describe, expect, it } from 'bun:test';
import {
  findPlaceholderMarkers,
  findStorageTypes,
  isValidDate,
  parseEnvExampleKeys,
  validateController,
  validateEnvCoverage,
  validateProcessorMentions,
  validateStorageInventory,
  type ProcessorManifest,
  type StorageInventory,
} from './legal-audit';

const manifest: ProcessorManifest = {
  lastReviewed: '2026-12-22',
  processors: [
    {
      id: 'cloudflare',
      name: 'Cloudflare',
      role: 'Hosting',
      data: 'Edge logs',
      location: 'Global edge',
      envKeys: ['R2_BUCKET'],
    },
  ],
  internalEnvKeys: ['DASHBOARD_PASSWORD'],
};

describe('legal helpers', () => {
  it('validates dates', () => {
    expect(isValidDate('2026-12-22')).toBe(true);
    expect(isValidDate('22-12-2026')).toBe(false);
    expect(isValidDate('2026-13-99')).toBe(false);
  });

  it('finds placeholder markers case-insensitively', () => {
    expect(findPlaceholderMarkers('TODO: fix [insert name]')).toEqual(['todo', '[insert']);
    expect(findPlaceholderMarkers('honest copy')).toEqual([]);
  });

  it('parses active env keys and ignores commented examples', () => {
    const source = [
      '#   DATABASE_URL=postgresql://example',
      'DATABASE_URL=',
      '#R2_BUCKET=old',
      'R2_BUCKET=',
      '  DASHBOARD_PASSWORD=',
    ].join('\n');
    expect(parseEnvExampleKeys(source)).toEqual(['DASHBOARD_PASSWORD', 'DATABASE_URL', 'R2_BUCKET']);
  });

  it('validates controller fields', () => {
    expect(
      validateController({
        name: 'Operator',
        service: 'F1 Intelligence Platform',
        contactEmail: 'me@example.com',
        updated: '2026-12-22',
      }),
    ).toEqual([]);
    const errors = validateController({
      name: '',
      service: '',
      contactEmail: 'nope',
      updated: 'soon',
    });
    expect(errors.length).toBe(4);
  });
});

describe('env coverage and processor mentions', () => {
  it('requires every env key to be classified and every declared key to exist', () => {
    expect(validateEnvCoverage(['R2_BUCKET', 'DASHBOARD_PASSWORD'], manifest)).toEqual([]);
    const missing = validateEnvCoverage(['R2_BUCKET', 'UNKNOWN_KEY'], manifest);
    expect(missing.some((error) => error.includes('"UNKNOWN_KEY" is not classified'))).toBe(true);
    const stale = validateEnvCoverage(['R2_BUCKET'], manifest);
    expect(stale.some((error) => error.includes('no env example has that active key'))).toBe(true);
  });

  it('requires processors to be named in the register and privacy page', () => {
    expect(validateProcessorMentions(manifest, 'Cloudflare', 'Cloudflare')).toEqual([]);
    const errors = validateProcessorMentions(manifest, 'register', 'privacy');
    expect(errors).toHaveLength(2);
  });
});

describe('storage inventory', () => {
  const inventory: StorageInventory = {
    lastReviewed: '2026-12-22',
    cookies: [
      {
        name: 'theme',
        category: 'preference',
        setBy: 'Web',
        purpose: 'Theme',
        duration: '1 year',
        source: 'apps/web/src/lib/theme.ts',
      },
    ],
    webStorageFiles: [
      {
        path: 'apps/web/src/lib/theme.ts',
        types: ['cookie'],
        keys: ['theme'],
        purpose: 'Theme cookie',
      },
    ],
  };

  it('detects real storage types while ignoring comments', () => {
    expect(findStorageTypes('// document.cookie in a comment\nexport const x = 1;')).toEqual([]);
    expect(findStorageTypes('window.localStorage.setItem("k", "v");')).toEqual(['localStorage']);
    expect(findStorageTypes("document.cookie = 'theme=dark';")).toEqual(['cookie']);
  });

  it('accepts a matching inventory', () => {
    expect(
      validateStorageInventory({
        inventory,
        privacyText: 'theme',
        usageByFile: new Map([['apps/web/src/lib/theme.ts', ['cookie']]]),
        existingFiles: new Set(['apps/web/src/lib/theme.ts']),
      }),
    ).toEqual([]);
  });

  it('flags undisclosed keys, type mismatches and unrecorded files', () => {
    const errors = validateStorageInventory({
      inventory,
      privacyText: 'nothing disclosed',
      usageByFile: new Map([
        ['apps/web/src/lib/theme.ts', ['localStorage']],
        ['apps/web/src/other.ts', ['localStorage']],
      ]),
      existingFiles: new Set(['apps/web/src/lib/theme.ts', 'apps/web/src/other.ts']),
    });
    expect(errors.some((error) => error.includes('does not disclose cookie "theme"'))).toBe(true);
    expect(errors.some((error) => error.includes('does not disclose storage key "theme"'))).toBe(true);
    expect(errors.some((error) => error.includes('says "apps/web/src/lib/theme.ts" uses cookie'))).toBe(true);
    expect(errors.some((error) => error.includes('missing storage type "localStorage"'))).toBe(true);
    expect(errors.some((error) => error.includes('apps/web/src/other.ts') && error.includes('not recorded'))).toBe(true);
  });
});
