import { readFileSync } from 'node:fs';

const TYPES = new Set(['feat', 'fix', 'refactor', 'style', 'chore', 'perf', 'data']);
const SCOPES = new Set([
  'web', 'api', 'db', 'etl', 'navbar', 'prediction', 'races', 'drivers', 'teams', 'ui', 'config', 'tools',
]);

const messageFile = process.argv[2];
if (!messageFile) {
  console.error('commit-msg: usage: bun run tools:commit-msg <message-file>');
  process.exit(2);
}

// Git's prepared message carries comment lines when an editor is used; they are not the message.
const lines = readFileSync(messageFile, 'utf8')
  .split('\n')
  .filter((line) => !line.startsWith('#'));

const subject = (lines[0] ?? '').trim();

if (/^(Merge |Revert |fixup! |squash! )/.test(subject)) {
  process.exit(0);
}

const forbiddenTrailer = lines.find((line) => /^(Co-Authored-By|Claude-Session):/i.test(line.trim()));
if (forbiddenTrailer) {
  console.error(`commit-msg: remove the forbidden trailer: ${forbiddenTrailer.trim()}`);
  process.exit(1);
}

if (subject.length > 72) {
  console.error(`commit-msg: subject is ${subject.length} characters; keep it at most 72`);
  process.exit(1);
}

if (subject.endsWith('.')) {
  console.error('commit-msg: subject must not end with a period');
  process.exit(1);
}

const match = /^([a-z]+)(?:\(([a-z0-9-]+)\))?!?: ([a-z0-9].*)$/.exec(subject);
if (!match) {
  console.error('commit-msg: expected "type(scope): lowercase imperative subject"');
  process.exit(1);
}

const [, type, scope] = match;

if (!TYPES.has(type)) {
  console.error(`commit-msg: type "${type}" is not one of ${[...TYPES].join(', ')}`);
  process.exit(1);
}

if (scope && !SCOPES.has(scope)) {
  console.error(`commit-msg: scope "${scope}" is not one of ${[...SCOPES].join(', ')}`);
  process.exit(1);
}

process.exit(0);
