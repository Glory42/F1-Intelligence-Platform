import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';

async function download(page: Page, name: RegExp) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name }).click(),
  ]);
  return { filename: file.suggestedFilename(), text: readFileSync(await file.path(), 'utf8') };
}

test('race results export as CSV and JSON from the rendered values', async ({ page }) => {
  await page.goto('/races/1');

  const csv = await download(page, /^csv$/i);
  expect(csv.filename).toBe('race-1-results.csv');
  const [header, first] = csv.text.trim().split('\r\n');
  expect(header).toBe('Pos,Code,Driver,Team,Points,Status');
  expect(first).toBe('1,VER,Max Verstappen,Red Bull Racing,25,Finished');

  const json = await download(page, /^json$/i);
  expect(json.filename).toBe('race-1-results.json');
  expect(JSON.parse(json.text)[0]).toMatchObject({
    Pos: 1, Code: 'VER', Driver: 'Max Verstappen', Team: 'Red Bull Racing', Points: '25',
  });
});

test('a sprint result exports with its own filename', async ({ page }) => {
  await page.goto('/races/2/sprint');

  const csv = await download(page, /^csv$/i);

  expect(csv.filename).toBe('race-2-sprint-results.csv');
  expect(csv.text.split('\r\n')[0]).toBe('Pos,Code,Driver,Team,Points,Status');
});

test('driver and team standings export with the season', async ({ page }) => {
  await page.goto('/drivers?year=2025');
  const drivers = await download(page, /^csv$/i);
  expect(drivers.filename).toBe('drivers-2025-standings.csv');
  expect(drivers.text).toContain('Max Verstappen');

  await page.goto('/teams?year=2025');
  const teams = await download(page, /^json$/i);
  expect(teams.filename).toBe('teams-2025-standings.json');
  expect(JSON.parse(teams.text)[0]).toMatchObject({ Pos: 1 });
});

test('the prediction table exports its visible columns', async ({ page }) => {
  await page.goto('/prediction/1');

  const csv = await download(page, /^csv$/i);

  expect(csv.filename).toBe('race-1-prediction.csv');
  expect(csv.text).toContain('Win %');
  expect(csv.text).toContain('Max Verstappen');
});
