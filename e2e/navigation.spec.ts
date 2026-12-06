import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('od interaktivnog primera do dashboarda i radnih stranica', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Treniraj za trku/ })).toBeVisible();
  await page.getByRole('button', { name: '21,1 km' }).click();
  await expect(page.getByRole('heading', { name: 'Polumaraton' })).toBeVisible();
  await page.getByRole('link', { name: /Počni sa planom/ }).click();
  await expect(page).toHaveURL(/\/prijava$/);
  await page.getByRole('button', { name: 'Registracija' }).click();
  await page.getByLabel('Korisničko ime').fill('trka' + Date.now());
  await page.getByLabel('Lozinka').fill('lozinka-za-proveru');
  await page.getByRole('button', { name: /Kreiraj nalog/ }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Spreman za prvi plan?' })).toBeVisible();
  for (const path of ['/novi-plan', '/moj-plan', '/dokumenti']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});

test('javni tok nema ozbiljne pristupačne greške', async ({ page }) => {
  for (const path of ['/', '/prijava']) {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.filter(item => ['critical', 'serious'].includes(item.impact ?? ''))).toEqual([]);
  }
});
