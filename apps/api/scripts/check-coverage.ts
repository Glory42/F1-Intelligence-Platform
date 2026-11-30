import { readFileSync } from 'node:fs';

const threshold = Number(process.env.COVERAGE_MIN ?? 50);
const lines = readFileSync('coverage/lcov.info', 'utf8').split('\n');
let found = 0;
let hit = 0;
let current = '';
let fileFound = 0;
let fileHit = 0;

for (const line of lines) {
  if (line.startsWith('SF:')) {
    current = line.slice(3);
    fileFound = 0;
    fileHit = 0;
  } else if (line.startsWith('LF:')) {
    fileFound = Number(line.slice(3));
  } else if (line.startsWith('LH:')) {
    fileHit = Number(line.slice(3));
    if (current.startsWith('src/')) {
      found += fileFound;
      hit += fileHit;
    }
  }
}

if (found === 0) {
  console.error('coverage: no src/ lines found in coverage/lcov.info');
  process.exit(1);
}

const percent = (hit / found) * 100;
console.log(`API src coverage: ${hit}/${found} = ${percent.toFixed(1)}% (floor ${threshold}%)`);
if (percent < threshold) process.exit(1);
