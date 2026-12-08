import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OPENAPI_PATH = 'apps/api/openapi.json';
const METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace'] as const;

interface Parameter {
  name: string;
  in: string;
  required?: boolean;
  schema?: { type?: string; enum?: unknown[] };
}

interface Operation {
  operationId?: string;
  parameters?: Parameter[];
  responses?: Record<string, unknown>;
}

type OpenApiDocument = { paths: Record<string, Record<string, Operation>> };

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

function loadFromGit(ref: string): string {
  return execFileSync('git', ['show', `${ref}:${OPENAPI_PATH}`], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function parse(source: string, label: string): OpenApiDocument {
  try {
    return JSON.parse(source) as OpenApiDocument;
  } catch {
    console.error(`openapi-diff: ${label} is not valid JSON`);
    process.exit(2);
  }
}

const baseRef = argument('--base') ?? 'origin/master';
const head = parse(readFileSync(join(REPO_ROOT, OPENAPI_PATH), 'utf8'), OPENAPI_PATH);

let baseSource: string;
try {
  baseSource = loadFromGit(baseRef);
} catch {
  console.error(`openapi-diff: cannot read ${OPENAPI_PATH} at ${baseRef}. Fetch the base branch first.`);
  process.exit(2);
}
const base = parse(baseSource, `${baseRef}:${OPENAPI_PATH}`);

const breaking: string[] = [];

for (const path of Object.keys(base.paths)) {
  const nextPath = head.paths[path];
  if (!nextPath) {
    breaking.push(`removed path ${path}`);
    continue;
  }

  for (const method of METHODS) {
    const previous = base.paths[path][method];
    if (!previous) continue;
    const next = nextPath[method];
    if (!next) {
      breaking.push(`removed ${method.toUpperCase()} ${path}`);
      continue;
    }

    if (previous.operationId && previous.operationId !== next.operationId) {
      breaking.push(`renamed operation ${method.toUpperCase()} ${path}: ${previous.operationId} -> ${next.operationId ?? '(none)'}`);
    }

    const nextParameters = new Map((next.parameters ?? []).map((param) => [`${param.in}:${param.name}`, param]));
    for (const param of previous.parameters ?? []) {
      const key = `${param.in}:${param.name}`;
      const replacement = nextParameters.get(key);
      if (!replacement) {
        breaking.push(`removed parameter ${key} on ${method.toUpperCase()} ${path}`);
        continue;
      }
      if (!param.required && replacement.required) {
        breaking.push(`parameter ${key} became required on ${method.toUpperCase()} ${path}`);
      }
      if (param.schema?.type && replacement.schema?.type && param.schema.type !== replacement.schema.type) {
        breaking.push(`parameter ${key} type changed on ${method.toUpperCase()} ${path}: ${param.schema.type} -> ${replacement.schema.type}`);
      }
      for (const value of param.schema?.enum ?? []) {
        if (!replacement.schema?.enum?.includes(value)) {
          breaking.push(`parameter ${key} dropped enum value ${JSON.stringify(value)} on ${method.toUpperCase()} ${path}`);
        }
      }
    }

    for (const status of Object.keys(previous.responses ?? {})) {
      if (!(status in (next.responses ?? {}))) {
        breaking.push(`removed response ${status} from ${method.toUpperCase()} ${path}`);
      }
    }
  }
}

if (breaking.length) {
  console.error(`openapi-diff: ${breaking.length} breaking change(s) against ${baseRef}:`);
  for (const item of breaking) console.error(`  - ${item}`);
  process.exit(1);
}

console.log(`openapi-diff: no breaking changes against ${baseRef} (${Object.keys(head.paths).length} paths)`);
