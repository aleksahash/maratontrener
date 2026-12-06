import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('glavne stranice i nalog', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Nalog' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('tab', { name: 'Novi nalog' }).click();
  await expect(page.getByRole('button', { name: 'Kreiraj nalog' })).toBeVisible();
  await page.getByRole('button', { name: 'Prikaži lozinku' }).click();
  await expect(page.getByLabel('Lozinka')).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Zatvori' }).click();
  for (const path of ['/novi-plan', '/moj-plan', '/dokumenti']) {
    await page.goto(path);
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});

test('početna strana nema ozbiljne pristupačne greške', async ({ page }) => {
  await page.goto('/');
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.filter(item => ['critical', 'serious'].includes(item.impact ?? ''))).toEqual([]);
});
