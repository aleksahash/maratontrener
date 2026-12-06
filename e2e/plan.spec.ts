import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { addDays, DAYS, today, weekday } from '../shared/logic.js';

test('registracija, plan, dnevnik i ponovna prijava', async ({ page }) => {
  const username = 'trener-' + randomUUID().slice(0, 18);
  const password = randomUUID();
  await page.goto('/prijava');
  await page.getByRole('button', { name: 'Registracija' }).click();
  await page.locator('form input[name="korisnicko_ime"]').fill(username);
  await page.locator('form input[name="lozinka"]').fill(password);
  await page.getByRole('button', { name: 'Kreiraj nalog' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/moj-plan');
  await page.getByRole('link', { name: 'Napravi novi plan' }).click();

  const start = today();
  const days = [0, 2, 4].map(offset => weekday(addDays(start, offset)));
  await page.getByLabel('Datum trke').fill(addDays(start, 70));
  await page.getByLabel('Distanca trke').selectOption('5');
  await page.getByLabel('Trenutni nivo').selectOption('pocetni');
  await page.getByLabel('Trenutni tempo').fill('7');
  await page.getByLabel('Koliko kilometara').fill('4');
  for (const day of days) await page.getByRole('checkbox', { name: DAYS[day], exact: true }).check();
  await page.getByLabel('Dan za duže trčanje').selectOption(String(days[2]));
  await page.getByRole('button', { name: 'Napravi plan' }).click();
  await expect(page).toHaveURL(/\/moj-plan\?id=\d+$/);
  await expect(page.getByText('0/30', { exact: true })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole('button', { name: 'Unesi rezultat' }).click();
  const activity = page.getByRole('dialog', { name: 'Lagano trčanje' });
  await expect(activity).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await activity.getByLabel('Pređena kilometraža').fill('3.5');
  await activity.getByLabel('Trajanje').fill('24');
  await activity.getByRole('button', { name: 'Sačuvaj aktivnost' }).click();
  await expect(page.getByText('Evidentirano · 3,5 km / 24 min')).toBeVisible();
  await expect(page.getByText('10 XP', { exact: true })).toBeVisible();
  await expect(page.getByText('1/30', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Uredi zapis' }).click();
  await activity.getByLabel('Vrsta aktivnosti').selectOption('cucnjevi');
  await expect(activity.getByLabel('Pređena kilometraža')).toBeHidden();
  await activity.getByLabel('Trajanje').fill('12');
  await activity.getByRole('button', { name: 'Sačuvaj aktivnost' }).click();
  await expect(page.getByText('Evidentirano · Čučnjevi / 12 min')).toBeVisible();
  await expect(page.getByText('0 km', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Uredi zapis' }).click();
  page.once('dialog', dialog => dialog.accept());
  await activity.getByRole('button', { name: 'Obriši zapis' }).click();
  await expect(page.getByRole('button', { name: 'Unesi rezultat' })).toBeVisible();
  await expect(page.getByText('0 XP', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Uredi ime plana' }).click();
  const rename = page.getByRole('dialog', { name: 'Uredi plan' });
  await rename.getByLabel('Ime ili nadimak').fill('Moja prva trka');
  await rename.getByRole('button', { name: 'Sačuvaj', exact: true }).click();
  const selected = page.getByLabel('Izaberi sačuvani plan').locator('option:checked');
  await expect(selected).toHaveText('Moja prva trka · 5 km');

  await page.getByRole('link', { name: username }).click();
  await page.getByRole('button', { name: 'Odjavi se' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/prijava');
  await page.locator('form input[name="korisnicko_ime"]').fill(username);
  await page.locator('form input[name="lozinka"]').fill(password);
  await page.getByRole('button', { name: 'Prijavi se' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/moj-plan');
  await expect(selected).toHaveText('Moja prva trka · 5 km');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Obriši plan' }).click();
  await expect(page.getByText('Još nemaš sačuvan plan.')).toBeVisible();
});
