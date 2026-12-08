import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const BUDGET = JSON.parse(readFileSync(join(import.meta.dir, 'budget.json'), 'utf8')) as {
  api: { maxGzipBytes: number };
  web: { maxGzipBytes: number };
};

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

function javascriptFiles(dir: string, skipWorker: boolean): string[] {
  const files: string[] = [];

  const walk = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        if (skipWorker && path.includes(`${join('dist', '_worker.js')}`)) continue;
        walk(path);
      } else if (entry.name.endsWith('.js') && !entry.name.endsWith('.map')) {
        files.push(path);
      }
    }
  };

  if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`not a directory: ${relative(REPO_ROOT, dir)}`);
  }
  walk(dir);
  return files;
}

function gzipBytes(files: string[]): number {
  return files.reduce((total, file) => total + gzipSync(readFileSync(file)).length, 0);
}

function check(label: 'api' | 'web', dir: string, files: string[]): boolean {
  const actual = gzipBytes(files);
  const max = BUDGET[label].maxGzipBytes;
  const kib = (bytes: number): string => `${(bytes / 1024).toFixed(1)} KiB`;
  const ok = actual <= max;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${label} bundle: ${kib(actual)} gzip across ${files.length} file(s) (budget ${kib(max)})`,
  );
  return ok;
}

const apiDir = argument('--api-dir');
const webDir = argument('--web-dir');

if (!apiDir && !webDir) {
  console.error('usage: bun run tools:bundle-budget --api-dir <wrangler-outdir> [--web-dir <astro-dist>]');
  process.exit(2);
}

let ok = true;

try {
  if (apiDir) ok = check('api', apiDir, javascriptFiles(apiDir, false)) && ok;
  if (webDir) ok = check('web', webDir, javascriptFiles(webDir, true)) && ok;
} catch (error) {
  console.error(`bundle-budget: ${(error as Error).message}`);
  process.exit(2);
}

if (!ok) {
  console.error('bundle-budget: a bundle grew past its budget. Trim the dependency or update the budget deliberately.');
  process.exit(1);
}
