import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { addDays, today } from '../shared/logic.js';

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
  await page.locator('input[type=file]').setInputFiles({ name: 'trening.md', mimeType: 'text/markdown', buffer: Buffer.from('# Moj trening\n\nDanas 5 km.') });
  await expect(page.getByRole('heading', { name: 'Moj trening' })).toBeVisible();
  await expect(page.getByText('5 reči')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Kopiraj tekst' })).toBeVisible();
  await page.goto('/novi-plan');
  await page.getByLabel('Datum trke').fill(addDays(today(), 70));
  await page.getByLabel('Distanca trke').selectOption('5');
  await page.getByLabel('Trenutni nivo').selectOption('pocetni');
  await page.getByLabel('Trenutni tempo (min/km)').fill('7.5');
  await page.getByLabel('Koliko kilometara možeš da pretrčiš odjednom?').fill('5');
  for (const day of ['Ponedeljak', 'Sreda', 'Subota']) await page.getByRole('checkbox', { name: day }).check();
  await page.getByRole('button', { name: 'Napravi plan' }).click();
  await expect(page).toHaveURL(/\/moj-plan\?id=\d+/);
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Napredak plana' })).toBeVisible();
});

test('javni tok nema ozbiljne pristupačne greške', async ({ page }) => {
  for (const path of ['/', '/prijava']) {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.filter(item => ['critical', 'serious'].includes(item.impact ?? ''))).toEqual([]);
  }
});
