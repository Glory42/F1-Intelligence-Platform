import { CHECKS } from './checks';

let failed = false;

for (const check of CHECKS) {
  const result = check();
  const mark = result.ok ? 'ok  ' : 'FAIL';
  console.log(`${mark} ${result.name}${result.detail ? `: ${result.detail}` : ''}`);
  if (!result.ok) failed = true;
}

if (failed) {
  console.error('\ntools:check failed. Fix the findings above; do not loosen the check.');
  process.exit(1);
}
