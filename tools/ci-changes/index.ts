import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { CI_SCOPES, classifyChangedFiles, type CiScopeMap } from './classify';

const readChangedFiles = (base: string, head: string): string[] | null => {
  const result = spawnSync('git', ['diff', '--name-only', '--no-renames', `${base}...${head}`], {
    encoding: 'utf8',
  });
  if (result.status !== 0 || result.error) return null;
  return result.stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
};

const writeOutputs = (scopes: CiScopeMap): void => {
  const lines = CI_SCOPES.map((scope) => `${scope}=${scopes[scope]}`);
  const githubOutput = process.env.GITHUB_OUTPUT;
  if (githubOutput) {
    appendFileSync(githubOutput, `${lines.join('\n')}\n`);
    return;
  }
  console.log(lines.join('\n'));
};

const allScopes = (): CiScopeMap =>
  Object.fromEntries(CI_SCOPES.map((scope) => [scope, true])) as CiScopeMap;

const argument = (name: string): string | undefined => {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
};

const main = (): void => {
  const args = process.argv.slice(2);
  if (args.includes('--all')) {
    writeOutputs(allScopes());
    return;
  }

  const base = argument('--base');
  const head = argument('--head');

  if (!base || !head) {
    console.error('ci-changes: missing --base/--head; falling back to all scopes.');
    writeOutputs(allScopes());
    return;
  }

  const files = readChangedFiles(base, head);
  if (files === null) {
    console.error('ci-changes: git diff failed; falling back to all scopes.');
    writeOutputs(allScopes());
    return;
  }

  writeOutputs(classifyChangedFiles(files));
};

main();
