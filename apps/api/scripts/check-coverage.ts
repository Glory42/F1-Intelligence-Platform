import { readFileSync } from 'node:fs';

const threshold = Number(process.env.COVERAGE_MIN ?? 50);
const lines = readFileSync('coverage/lcov.info', 'utf8').split('\n');
let found = 0;
let hit = 0;
let current: { file: string; found: number; hit: number } | null = null;

for (const line of lines) {
  if (line.startsWith('SF:')) {
    current = { file: line.slice(3), found: 0, hit: 0 };
  } else if (current && line.startsWith('LF:')) {
    current.found = Number(line.slice(3));
  } else if (current && line.startsWith('LH:')) {
    current.hit = Number(line.slice(3));
    if (current.file.startsWith('src/')) {
      found += current.found;
      hit += current.hit;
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
