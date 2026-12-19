// Deliberate console message: a hint for visitors who open devtools.
export function logPitWallHint(): void {
  const style = 'color:#c084fc;font-weight:700;font-family:monospace';
  // eslint-disable-next-line no-console -- the pit-wall hint is the easter egg itself
  console.log(
    '%cPIT WALL -> DRIVER',
    style,
    '\nYou found the garage. Try ^ ^ v v < > < > B A on any page, or visit /boxbox.',
  );
}
