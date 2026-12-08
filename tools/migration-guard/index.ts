import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const MIGRATIONS_DIR = 'apps/api/drizzle/migrations';
const ALLOW_MARKER = /migration-guard:\s*allow/i;
const DESTRUCTIVE = /\b(DROP\s+(?:TABLE|COLUMN|CONSTRAINT|INDEX|TYPE|SCHEMA)|TRUNCATE)\b/i;

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

const baseRef = argument('--base') ?? 'origin/master';

try {
  execFileSync('git', ['rev-parse', '--verify', '--quiet', baseRef], { cwd: REPO_ROOT });
} catch {
  console.error(`migration-guard: cannot resolve base ref "${baseRef}". Fetch it or pass --base <ref>.`);
  process.exit(2);
}

const changed = execFileSync(
  'git',
  ['diff', '--name-only', '--diff-filter=AM', baseRef, '--', MIGRATIONS_DIR],
  { cwd: REPO_ROOT, encoding: 'utf8' },
)
  .split('\n')
  .filter((file) => file.endsWith('.sql'));

const findings: string[] = [];

for (const file of changed) {
  const source = readFileSync(join(REPO_ROOT, file), 'utf8');
  if (ALLOW_MARKER.test(source)) continue;

  source.split('\n').forEach((line, index) => {
    if (DESTRUCTIVE.test(line)) findings.push(`${file}:${index + 1} ${line.trim()}`);
  });
}

if (findings.length) {
  console.error('migration-guard: destructive SQL in a migration changed since ' + baseRef + ':');
  for (const finding of findings) console.error(`  - ${finding}`);
  console.error('Add "-- migration-guard: allow <reason>" only when the data loss is intended.');
  process.exit(1);
}

console.log(`migration-guard: ${changed.length} changed migration file(s), no unacknowledged destructive SQL`);
