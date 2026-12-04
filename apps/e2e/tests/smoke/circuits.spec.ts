import { test, expect, type Page } from '@playwright/test';

const views = (page: Page) => page.getByRole('navigation', { name: 'Circuits views' });

test("the circuits page shows this season's circuits, with every circuit one tab away", async ({ page }) => {
  await page.goto('/circuits');

  await expect(views(page).getByRole('link')).toHaveText(['This season', 'All circuits']);
  await expect(page.getByRole('link', { name: /Autodromo Nazionale Monza/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Hockenheimring/ })).toHaveCount(0);

  await views(page).getByRole('link', { name: 'All circuits' }).click();
  await expect(page).toHaveURL(/\/circuits\?tab=all$/);
  await expect(page.getByRole('link', { name: /Hockenheimring/ })).toBeVisible();
});

test('the circuits page badges each circuit and filters by track type', async ({ page }) => {
  await page.goto('/circuits?tab=all');

  await expect(page.getByRole('link', { name: /Autodromo Nazionale Monza/ })).toContainText('High speed');

  const types = page.getByRole('group', { name: 'Filter by track type' });
  await types.getByRole('button', { name: 'High downforce' }).click();
  await expect(page.getByRole('link', { name: /Hockenheimring/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Autodromo Nazionale Monza/ })).toHaveCount(0);
});
