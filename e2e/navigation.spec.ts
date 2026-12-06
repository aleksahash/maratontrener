import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('glavne stranice i nalog', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Prijava' }).first().click();
  await expect(page).toHaveURL(/\/prijava$/);
  await page.getByRole('link', { name: 'Registracija' }).click();
  await expect(page.getByRole('button', { name: 'Kreiraj nalog' })).toBeVisible();
  await page.getByRole('button', { name: 'Prikaži lozinku' }).click();
  await expect(page.getByLabel('Lozinka')).toHaveAttribute('type', 'text');
  for (const path of ['/novi-plan', '/moj-plan', '/dokumenti']) {
    await page.goto(path);
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});

test('početna strana nema ozbiljne pristupačne greške', async ({ page }) => {
  await page.goto('/');
  const city = page.getByLabel('Grad prognoze');
  await city.selectOption({ index: 1 });
  const selected = await city.inputValue();
  await page.reload();
  await expect(page.getByLabel('Grad prognoze')).toHaveValue(selected);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.filter(item => ['critical', 'serious'].includes(item.impact ?? ''))).toEqual([]);
  await page.goto('/prijava');
  const authResults = await new AxeBuilder({ page }).analyze();
  expect(authResults.violations.filter(item => ['critical', 'serious'].includes(item.impact ?? ''))).toEqual([]);
});
