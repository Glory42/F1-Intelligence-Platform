import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGAL_CONTROLLER } from '../../apps/web/src/features/legal/controller';

const REPO_ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));

export const REQUIRED_LEGAL_FILES = [
  'docs/legal/README.md',
  'docs/legal/compliance-register.md',
  'docs/legal/open-questions.md',
  'docs/legal/runbook-data-requests.md',
  'docs/legal/processors.json',
  'docs/legal/storage-inventory.json',
  'docs/adr/0020-lightweight-legal-compliance.md',
  'apps/web/src/features/legal/controller.ts',
  'apps/web/src/pages/privacy.astro',
] as const;

export const REQUIRED_REGISTER_HEADINGS = [
  '## Data controller',
  '## Data inventory',
  '## Legal bases',
  '## Processors and recipients',
  '## International transfers',
  '## Retention',
  '## Cookies and local storage',
  '## Data subject rights',
  '## Security measures',
  '## Known gaps and open questions',
  '## Change log',
] as const;

export const ENV_EXAMPLE_PATHS = ['apps/api/.env.example', 'data-engine/.env.example'] as const;

const PLACEHOLDER_PATTERN =
  /\b(?:TODO|TBD|FIXME|lorem ipsum|placeholder)\b|\[(?:insert|company|name|address|email)\b/gi;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const STORAGE_APIS = [
  { type: 'localStorage', pattern: /\blocalStorage\b/ },
  { type: 'sessionStorage', pattern: /\bsessionStorage\b/ },
  { type: 'cookie', pattern: /\bdocument\.cookie\b/ },
  { type: 'indexedDB', pattern: /\bindexedDB\b/ },
] as const;

export type ProcessorEntry = {
  id: string;
  name: string;
  role: string;
  data: string;
  location: string;
  envKeys: string[];
};

export type ProcessorManifest = {
  lastReviewed: string;
  processors: ProcessorEntry[];
  internalEnvKeys: string[];
};

export type CookieEntry = {
  name: string;
  category: string;
  setBy: string;
  purpose: string;
  duration: string;
  source: string;
};

export type WebStorageFileEntry = {
  path: string;
  types: string[];
  keys: string[];
  purpose: string;
};

export type StorageInventory = {
  lastReviewed: string;
  cookies: CookieEntry[];
  webStorageFiles: WebStorageFileEntry[];
};

export type LegalController = {
  name: string;
  service: string;
  contactEmail: string;
  updated: string;
};

const read = (rootDir: string, relativePath: string): string =>
  readFileSync(resolve(rootDir, relativePath), 'utf8');

const toPosix = (value: string): string => value.split(sep).join('/');

export const isValidDate = (value: string): boolean =>
  DATE_PATTERN.test(value) && !Number.isNaN(Date.parse(value));

export const findPlaceholderMarkers = (text: string): string[] => {
  const matches = text.match(PLACEHOLDER_PATTERN);
  if (!matches) return [];
  return [...new Set(matches.map((match) => match.toLowerCase()))];
};

export const parseEnvExampleKeys = (source: string): string[] => {
  const keys = new Set<string>();
  for (const line of source.split(/\r?\n/)) {
    const trimmed = line.trimStart();
    if (trimmed.startsWith('#')) continue;
    const match = /^([A-Z][A-Z0-9_]*)=/.exec(trimmed);
    if (match?.[1]) keys.add(match[1]);
  }
  return [...keys].sort();
};

export const validateController = (controller: LegalController): string[] => {
  const errors: string[] = [];
  if (!controller.name.trim()) errors.push('LEGAL_CONTROLLER.name is empty');
  if (!controller.service.trim()) errors.push('LEGAL_CONTROLLER.service is empty');
  if (!controller.contactEmail.includes('@')) {
    errors.push('LEGAL_CONTROLLER.contactEmail is not an email');
  }
  if (!controller.updated || !isValidDate(controller.updated)) {
    errors.push('LEGAL_CONTROLLER.updated must be a valid YYYY-MM-DD date');
  }
  return errors;
};

export const validateEnvCoverage = (
  envKeys: readonly string[],
  manifest: ProcessorManifest,
): string[] => {
  const errors: string[] = [];
  if (!isValidDate(manifest.lastReviewed)) {
    errors.push('docs/legal/processors.json has an invalid lastReviewed date');
  }

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const declared = new Map<string, string>();

  for (const processor of manifest.processors) {
    if (!processor.id || !processor.name || !processor.role || !processor.data || !processor.location) {
      errors.push(`processors.json processor "${processor.id || '(missing id)'}" is missing a field`);
    }
    if (seenIds.has(processor.id)) errors.push(`processors.json repeats processor id "${processor.id}"`);
    if (seenNames.has(processor.name)) errors.push(`processors.json repeats processor name "${processor.name}"`);
    seenIds.add(processor.id);
    seenNames.add(processor.name);

    for (const key of processor.envKeys) {
      if (declared.has(key)) errors.push(`processors.json lists env key "${key}" more than once`);
      declared.set(key, processor.name);
    }
  }

  for (const key of manifest.internalEnvKeys) {
    if (declared.has(key)) errors.push(`processors.json lists env key "${key}" more than once`);
    declared.set(key, 'internal');
  }

  const envKeySet = new Set(envKeys);
  for (const key of envKeys) {
    if (!declared.has(key)) {
      errors.push(
        `env key "${key}" is not classified in docs/legal/processors.json (assign it to a processor or internalEnvKeys)`,
      );
    }
  }
  for (const [key, owner] of declared) {
    if (!envKeySet.has(key)) {
      errors.push(
        `docs/legal/processors.json lists key "${key}" (${owner}) but no env example has that active key`,
      );
    }
  }

  return errors;
};

export const validateProcessorMentions = (
  manifest: ProcessorManifest,
  registerText: string,
  privacyText: string,
): string[] => {
  const errors: string[] = [];
  for (const processor of manifest.processors) {
    if (!registerText.includes(processor.name)) {
      errors.push(`compliance register does not mention processor "${processor.name}"`);
    }
    if (!privacyText.includes(processor.name)) {
      errors.push(`privacy page does not mention processor "${processor.name}"`);
    }
  }
  return errors;
};

export const stripComments = (source: string): string => {
  let result = '';
  let index = 0;
  while (index < source.length) {
    if (source.startsWith('<!--', index)) {
      const end = source.indexOf('-->', index + 4);
      if (end === -1) break;
      index = end + 3;
      continue;
    }
    if (source.startsWith('/*', index)) {
      const end = source.indexOf('*/', index + 2);
      if (end === -1) break;
      index = end + 2;
      continue;
    }
    if (source.startsWith('//', index) && source[index - 1] !== ':') {
      const end = source.indexOf('\n', index + 2);
      if (end === -1) break;
      result += '\n';
      index = end + 1;
      continue;
    }
    result += source[index];
    index += 1;
  }
  return result;
};

export const findStorageTypes = (source: string): string[] =>
  STORAGE_APIS.filter((api) => api.pattern.test(stripComments(source))).map((api) => api.type);

export const validateStorageInventory = (input: {
  inventory: StorageInventory;
  privacyText: string;
  usageByFile: ReadonlyMap<string, readonly string[]>;
  existingFiles: ReadonlySet<string>;
}): string[] => {
  const { inventory, privacyText, usageByFile, existingFiles } = input;
  const errors: string[] = [];

  if (!isValidDate(inventory.lastReviewed)) {
    errors.push('docs/legal/storage-inventory.json has an invalid lastReviewed date');
  }

  const allowedTypes = new Set<string>(STORAGE_APIS.map((api) => api.type));
  const cookieNames = new Set<string>();
  for (const cookie of inventory.cookies) {
    if (!cookie.name || !cookie.category || !cookie.setBy || !cookie.purpose || !cookie.duration) {
      errors.push(`storage-inventory.json cookie "${cookie.name || '(missing name)'}" is missing a field`);
    }
    if (cookieNames.has(cookie.name)) {
      errors.push(`storage-inventory.json repeats cookie "${cookie.name}"`);
    }
    cookieNames.add(cookie.name);
    if (cookie.name && !privacyText.includes(cookie.name)) {
      errors.push(`privacy page does not disclose cookie "${cookie.name}"`);
    }
  }

  const recordedFiles = new Map<string, WebStorageFileEntry>();
  for (const entry of inventory.webStorageFiles) {
    if (recordedFiles.has(entry.path)) {
      errors.push(`storage-inventory.json repeats web storage file "${entry.path}"`);
    }
    recordedFiles.set(entry.path, entry);

    if (!existingFiles.has(entry.path)) {
      errors.push(`storage-inventory.json lists missing file "${entry.path}"`);
      continue;
    }
    const actualTypes = usageByFile.get(entry.path) ?? [];
    if (entry.types.length === 0) errors.push(`storage-inventory.json entry "${entry.path}" has no storage types`);
    if (entry.keys.length === 0) errors.push(`storage-inventory.json entry "${entry.path}" has no keys`);
    if (!entry.purpose.trim()) errors.push(`storage-inventory.json entry "${entry.path}" has no purpose`);

    for (const type of entry.types) {
      if (!allowedTypes.has(type)) {
        errors.push(`storage-inventory.json entry "${entry.path}" has unknown storage type "${type}"`);
      }
      if (!actualTypes.includes(type)) {
        errors.push(`storage-inventory.json says "${entry.path}" uses ${type}, but it does not`);
      }
    }
    for (const type of actualTypes) {
      if (!entry.types.includes(type)) {
        errors.push(`storage-inventory.json entry "${entry.path}" is missing storage type "${type}"`);
      }
    }
    for (const key of entry.keys) {
      if (!privacyText.includes(key)) {
        errors.push(`privacy page does not disclose storage key "${key}" (${entry.path})`);
      }
    }
  }

  for (const file of usageByFile.keys()) {
    if (!recordedFiles.has(file)) {
      errors.push(
        `web storage usage in "${file}" is not recorded in docs/legal/storage-inventory.json (and the privacy page)`,
      );
    }
  }

  return errors;
};

const walk = (directory: string, predicate: (path: string) => boolean): string[] => {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(fullPath, predicate));
    } else if (entry.isFile() && predicate(fullPath)) {
      files.push(fullPath);
    }
  }
  return files;
};

export const scanWebStorage = (
  rootDir: string,
): { usageByFile: Map<string, string[]>; existingFiles: Set<string> } => {
  const webRoot = resolve(rootDir, 'apps/web');
  const candidates = walk(
    resolve(webRoot, 'src'),
    (path) => /\.(?:ts|tsx|astro)$/.test(path),
  )
    .map((path) => toPosix(relative(rootDir, path)))
    // Legal copy describes storage in prose; only real usages count.
    .filter(
      (file) =>
        !file.startsWith('apps/web/src/features/legal/') &&
        file !== 'apps/web/src/pages/privacy.astro',
    );

  const usageByFile = new Map<string, string[]>();
  const existingFiles = new Set<string>(candidates);
  for (const file of candidates) {
    const types = findStorageTypes(read(rootDir, file));
    if (types.length > 0) usageByFile.set(file, types);
  }
  return { usageByFile, existingFiles };
};

export const validateRegister = (register: string): string[] => {
  const errors: string[] = [];
  for (const heading of REQUIRED_REGISTER_HEADINGS) {
    if (!register.includes(heading)) {
      errors.push(`docs/legal/compliance-register.md is missing heading "${heading}"`);
    }
  }
  const reviewed = /^Last reviewed:\s*(\d{4}-\d{2}-\d{2})\s*$/m.exec(register)?.[1];
  if (!reviewed || !isValidDate(reviewed)) {
    errors.push("docs/legal/compliance-register.md must contain a valid 'Last reviewed: YYYY-MM-DD' line");
  }
  return errors;
};

export const runLegalAudit = (rootDir: string = REPO_ROOT): string[] => {
  const errors: string[] = [];

  for (const file of REQUIRED_LEGAL_FILES) {
    if (!existsSync(resolve(rootDir, file))) errors.push(`${file} is missing`);
  }

  errors.push(...validateController(LEGAL_CONTROLLER));

  const privacyPagePath = 'apps/web/src/pages/privacy.astro';
  const footerPath = 'apps/web/src/components/layout/Footer.astro';
  let privacySource = '';
  if (existsSync(resolve(rootDir, privacyPagePath))) {
    privacySource = read(rootDir, privacyPagePath);
    if (!privacySource.includes('LEGAL_CONTROLLER.contactEmail')) {
      errors.push('privacy.astro must render LEGAL_CONTROLLER.contactEmail');
    }
    if (!privacySource.includes('LEGAL_CONTROLLER.updated')) {
      errors.push('privacy.astro must render LEGAL_CONTROLLER.updated');
    }
    for (const marker of findPlaceholderMarkers(privacySource)) {
      errors.push(`privacy.astro contains placeholder marker "${marker}"`);
    }
  }
  if (existsSync(resolve(rootDir, footerPath))) {
    if (!read(rootDir, footerPath).includes('/privacy')) {
      errors.push('Footer.astro does not link to /privacy');
    }
  } else {
    errors.push(`${footerPath} is missing`);
  }

  const registerPath = 'docs/legal/compliance-register.md';
  let registerText = '';
  if (existsSync(resolve(rootDir, registerPath))) {
    registerText = read(rootDir, registerPath);
    errors.push(...validateRegister(registerText));
  }

  const envKeys = new Set<string>();
  for (const envPath of ENV_EXAMPLE_PATHS) {
    if (!existsSync(resolve(rootDir, envPath))) {
      errors.push(`${envPath} is missing`);
      continue;
    }
    for (const key of parseEnvExampleKeys(read(rootDir, envPath))) envKeys.add(key);
  }

  const processorsPath = 'docs/legal/processors.json';
  if (existsSync(resolve(rootDir, processorsPath))) {
    try {
      const manifest = JSON.parse(read(rootDir, processorsPath)) as ProcessorManifest;
      errors.push(...validateEnvCoverage([...envKeys].sort(), manifest));
      errors.push(...validateProcessorMentions(manifest, registerText, privacySource));
    } catch {
      errors.push(`${processorsPath} is not valid JSON`);
    }
  }

  const inventoryPath = 'docs/legal/storage-inventory.json';
  if (existsSync(resolve(rootDir, inventoryPath))) {
    try {
      const inventory = JSON.parse(read(rootDir, inventoryPath)) as StorageInventory;
      const { usageByFile, existingFiles } = scanWebStorage(rootDir);
      errors.push(
        ...validateStorageInventory({
          inventory,
          privacyText: privacySource,
          usageByFile,
          existingFiles,
        }),
      );
    } catch {
      errors.push(`${inventoryPath} is not valid JSON`);
    }
  }

  return errors;
};

const main = (): void => {
  const errors = runLegalAudit();

  if (errors.length > 0) {
    console.error(`Legal audit failed (${errors.length} issue${errors.length === 1 ? '' : 's'}):`);
    for (const error of errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }

  console.info(
    'Legal audit passed: controller, privacy page, compliance register, processors and browser storage inventory are in sync.',
  );
};

if (import.meta.main) {
  main();
}
