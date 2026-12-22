import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAgentAudit } from './agent-audit';
import { runLegalAudit } from './legal-audit';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));

export interface CheckResult {
  name: string;
  ok: boolean;
  detail?: string;
}

const SKIP_DIRS = new Set([
  'node_modules', '__pycache__', '.wrangler', 'dist', 'coverage', '.astro', 'test-results',
  'playwright-report', '.git', 'venv', '.venv',
]);

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path, out);
    } else {
      out.push(path);
    }
  }
  return out;
}

const agentFile = join(REPO_ROOT, 'AGENTS.md');
const AGENTS_LIMIT = 32 * 1024;

export function checkAgentsSize(): CheckResult {
  const size = statSync(agentFile).size;
  return {
    name: 'AGENTS.md under Codex project_doc_max_bytes',
    ok: size < AGENTS_LIMIT,
    detail: `${size} / ${AGENTS_LIMIT} bytes; move detail into docs/ before it truncates`,
  };
}

export function checkNoBunLock(): CheckResult {
  const lockfiles = walk(REPO_ROOT)
    .filter((path) => path.split('/').pop() === 'bun.lock')
    .map((path) => relative(REPO_ROOT, path));
  return {
    name: 'pnpm owns the workspace lockfile (no bun.lock)',
    ok: lockfiles.length === 0,
    detail: lockfiles.length ? lockfiles.join(', ') : undefined,
  };
}

function listFiles(dir: string): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  for (const path of walk(dir)) {
    files.set(relative(dir, path), readFileSync(path));
  }
  return files;
}

export function checkSkillsParity(): CheckResult {
  const claude = listFiles(join(REPO_ROOT, '.claude/skills'));
  const agents = listFiles(join(REPO_ROOT, '.agents/skills'));
  const problems: string[] = [];

  for (const [name, content] of claude) {
    const copy = agents.get(name);
    if (!copy) problems.push(`missing in .agents/skills: ${name}`);
    else if (!copy.equals(content)) problems.push(`different: ${name}`);
  }
  for (const name of agents.keys()) {
    if (!claude.has(name)) problems.push(`extra in .agents/skills: ${name}`);
  }

  return {
    name: '.claude/skills and .agents/skills match',
    ok: problems.length === 0,
    detail: problems.length ? problems.slice(0, 5).join('; ') : undefined,
  };
}

interface DocFrontmatter {
  title?: string;
  description?: string;
  order?: number;
}

function frontmatterOf(source: string): DocFrontmatter {
  const block = /^---\n([\s\S]*?)\n---/.exec(source)?.[1] ?? '';
  const read = (key: string): string | undefined =>
    new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(block)?.[1]?.trim().replace(/^["']|["']$/g, '');
  const order = read('order');

  return {
    title: read('title'),
    description: read('description'),
    order: order === undefined ? undefined : Number(order),
  };
}

export function checkDocsFrontmatter(): CheckResult {
  const docsDir = join(REPO_ROOT, 'docs');
  const files = readdirSync(docsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => entry.name);
  const problems: string[] = [];
  const orders = new Map<number, string>();

  for (const file of files) {
    const front = frontmatterOf(readFileSync(join(docsDir, file), 'utf8'));
    if (!front.title) problems.push(`${file}: missing title`);
    if (!front.description) problems.push(`${file}: missing description`);
    if (front.order === undefined || Number.isNaN(front.order)) {
      problems.push(`${file}: missing numeric order`);
      continue;
    }
    const duplicate = orders.get(front.order);
    if (duplicate) problems.push(`${file}: order ${front.order} also used by ${duplicate}`);
    else orders.set(front.order, file);
  }

  return {
    name: 'docs/ frontmatter and unique order',
    ok: problems.length === 0,
    detail: problems.length ? problems.slice(0, 5).join('; ') : `${files.length} docs`,
  };
}

const CODEMAP_ROOTS = [
  'apps/api/src', 'apps/api/scripts', 'apps/web/src', 'apps/og/src', 'apps/e2e/tests',
  'apps/e2e/fixtures', 'data-engine/src', 'data-engine/scripts', 'tools',
];
const CODEMAP_EXTENSIONS = /\.(ts|tsx|astro|py|js|mjs|sh)$/;
// Generic stems appear in prose for reasons unrelated to the file list.
const CODEMAP_SKIP_STEMS = new Set(['index', 'types', 'package', 'main', 'setup', 'conftest']);
const DECLARATION_FILE = /\.d\.ts$/;

export function checkCodemap(): CheckResult {
  const codemap = readFileSync(join(REPO_ROOT, 'CODEMAP.md'), 'utf8');
  const missing: string[] = [];

  for (const root of CODEMAP_ROOTS) {
    const dir = join(REPO_ROOT, root);
    for (const path of walk(dir)) {
      const name = path.split('/').pop() ?? '';
      if (!CODEMAP_EXTENSIONS.test(name) || DECLARATION_FILE.test(name)) continue;
      const stem = name.replace(/\.[^.]+$/, '');
      if (CODEMAP_SKIP_STEMS.has(stem)) continue;
      if (!codemap.includes(stem)) missing.push(relative(REPO_ROOT, path));
    }
  }

  return {
    name: 'CODEMAP.md lists every source file',
    ok: missing.length === 0,
    detail: missing.length
      ? `${missing.length} missing: ${missing.slice(0, 8).join(', ')}`
      : `${CODEMAP_ROOTS.length} source roots`,
  };
}

export function checkFreeTierConfig(): CheckResult {
  const config = readFileSync(join(REPO_ROOT, 'apps/api/wrangler.toml'), 'utf8');
  const problems: string[] = [];

  if (/kv_namespaces/.test(config)) problems.push('KV binding (free tier writes were exhausted, ADR 0012)');
  if (/\[triggers\]/.test(config) || /^\s*crons\s*=/m.test(config)) problems.push('cron trigger (no new polling or wake-ups)');
  if (/^\s*workers_dev\s*=\s*true/m.test(config)) problems.push('workers_dev = true (bypasses the custom-domain edge cache)');

  return {
    name: 'Cloudflare config stays inside the free-tier rules',
    ok: problems.length === 0,
    detail: problems.length ? problems.join('; ') : undefined,
  };
}

export function checkTestDatabase(): CheckResult {
  const files = ['apps/api/.env.test', 'docker-compose.test.yml'];
  const offenders = files.filter((file) => {
    const path = join(REPO_ROOT, file);
    const stats = statSync(path, { throwIfNoEntry: false });
    return stats !== undefined && readFileSync(path, 'utf8').includes('neon.tech');
  });

  return {
    name: 'tests never point at Neon',
    ok: offenders.length === 0,
    detail: offenders.length ? `neon.tech in ${offenders.join(', ')}` : undefined,
  };
}

export function checkAgentSystem(): CheckResult {
  const errors = runAgentAudit(REPO_ROOT);
  return {
    name: 'agent system: skills valid/documented, docs/templates/runbooks present, lessons healthy, index links resolve',
    ok: errors.length === 0,
    detail: errors.length ? errors.join('; ') : undefined,
  };
}

export function checkLegalSystem(): CheckResult {
  const errors = runLegalAudit(REPO_ROOT);
  return {
    name: 'legal system: controller, privacy page, register, processors and storage inventory in sync',
    ok: errors.length === 0,
    detail: errors.length ? errors.slice(0, 5).join('; ') : undefined,
  };
}

export const CHECKS: Array<() => CheckResult> = [
  checkAgentsSize,
  checkNoBunLock,
  checkSkillsParity,
  checkDocsFrontmatter,
  checkCodemap,
  checkFreeTierConfig,
  checkTestDatabase,
  checkAgentSystem,
  checkLegalSystem,
];
