import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { addDays, today } from '../shared/logic.js';

test('od interaktivnog primera do dashboarda i radnih stranica', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Trči prema svom cilju.' })).toBeVisible();
  const halfMarathon = page.getByRole('button', { name: 'Polumaraton' });
  await halfMarathon.click();
  await expect(halfMarathon).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Napravi plan treninga' }).click();
  await expect(page).toHaveURL(/\/prijava\?povratak=%2Fnovi-plan$/);
  await page.getByRole('button', { name: 'Registracija' }).click();
  await page.getByLabel('Korisničko ime').fill('trka' + Date.now());
  await page.getByLabel('Lozinka').fill('lozinka-za-proveru');
  await page.getByRole('button', { name: /Kreiraj nalog/ }).click();
  await expect(page).toHaveURL(/\/novi-plan$/);
  await page.getByRole('link', { name: 'Pregled', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Pregled treninga' })).toBeVisible();
  await expect(page.getByText('Nema aktivnog plana')).toBeVisible();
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
  await expect(page.getByRole('heading', { name: 'Pregled treninga' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Otvori raspored' })).toBeVisible();
});

test('javni kalkulator prikazuje tačnu distancu i vreme na cilju maratona', async ({ page }) => {
  await page.goto('/tempo');
  await expect(page.getByRole('heading', { name: 'Kalkulator tempa' })).toBeVisible();
  await page.getByLabel('Deonica').selectOption('1');
  const finish = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Cilj · 42,195 km' }) });
  await expect(finish.getByRole('cell', { name: '3:30:00' })).toBeVisible();
});

test('javni tok nema ozbiljne pristupačne greške', async ({ page }) => {
  for (const path of ['/', '/prijava', '/tempo']) {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.filter(item => ['critical', 'serious'].includes(item.impact ?? ''))).toEqual([]);
  }
});
