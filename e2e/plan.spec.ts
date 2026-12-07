import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { addDays, DAYS, today, weekday } from '../shared/logic.js';

test('trkač pravi plan, beleži rezultat i prilagođava buduće treninge', async ({
  page,
}) => {
  const email = 'trener-' + randomUUID().slice(0, 18) + '@primer.rs';
  const password = randomUUID();
  await page.goto('/prijava');
  await page.getByRole('button', { name: 'Registracija' }).click();
  await page.getByLabel('Ime', { exact: true }).fill('Trkač');
  await page.getByLabel('Adresa e-pošte').fill(email);
  await page.getByLabel('Lozinka', { exact: true }).fill(password);
  await page.getByLabel('Potvrdi lozinku').fill(password);
  await page.getByRole('button', { name: 'Napravi nalog' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/moj-plan');
  await page.getByRole('link', { name: 'Napravi novi plan' }).click();

  const start = today();
  const days = [0, 2, 4].map((offset) => weekday(addDays(start, offset)));
  await page.getByRole('button', { name: 'Nastavi' }).click();
  await expect(page.getByRole('alert')).toBeFocused();
  await page.getByRole('radio', { name: '5 km', exact: true }).check();
  await page.getByRole('button', { name: 'Za 9 nedelja' }).click();
  await expect(page.getByLabel('Datum trke')).toHaveValue(addDays(start, 63));
  await page.getByLabel('Datum trke').fill(addDays(start, 70));
  await page.getByRole('button', { name: 'Nastavi' }).click();
  await expect(
    page.getByRole('heading', { name: 'Trenutna forma' }),
  ).toBeFocused();
  await page.getByLabel('Trenutni nivo').selectOption('pocetni');
  await page.getByLabel('Trenutni tempo').fill('7');
  await expect(page.getByText('35:00', { exact: true })).toBeVisible();
  await page.getByLabel('Koliko kilometara').fill('4');
  await page.getByRole('button', { name: 'Nazad' }).click();
  await expect(
    page.getByRole('radio', { name: '5 km', exact: true }),
  ).toBeChecked();
  await expect(page.getByLabel('Datum trke')).toHaveValue(addDays(start, 70));
  await page.getByRole('button', { name: 'Nastavi' }).click();
  await expect(page.getByLabel('Koliko kilometara')).toHaveValue('4');
  await page.getByRole('button', { name: 'Nastavi' }).click();
  for (const day of days)
    await page.getByRole('checkbox', { name: DAYS[day], exact: true }).check();
  await page.getByLabel('Dan za duže trčanje').selectOption(String(days[2]));
  await page.getByRole('button', { name: 'Pregledaj plan' }).click();
  await expect(
    page.getByRole('heading', { name: 'Prva nedelja treninga' }),
  ).toBeVisible();
  await expect(page.getByText('Dugo trčanje', { exact: true })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: 'Napravi plan' }).click();
  await expect(page).toHaveURL(/\/moj-plan\?id=\d+$/);
  await expect(page.getByRole('heading', { name: 'Nedelja 1' })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  const danas = page.locator('li[data-danas="true"]');
  await danas.getByRole('button', { name: /Lagano trčanje/ }).click();
  const detalji = page.getByRole('region', { name: 'Lagano trčanje' });
  await expect(detalji).toBeVisible();
  await expect(detalji.getByText(/Intenzitet: lagano/)).toBeVisible();
  await detalji.getByLabel('Pređena kilometraža').fill('3.5');
  await detalji.getByLabel('Trajanje').fill('24');
  await detalji.getByLabel('Osećaj napora').fill('6');
  await detalji.getByRole('button', { name: 'Unesi rezultat' }).click();
  await expect(danas.getByText('Evidentirano · 3,5 km / 24 min')).toBeVisible();

  await danas.getByRole('button', { name: /Lagano trčanje/ }).click();
  await expect(detalji.getByLabel('Osećaj napora')).toHaveValue('6');
  await detalji.getByRole('button', { name: 'Označi kao propušteno' }).click();
  await expect(danas.getByText('Propušteno')).toBeVisible();
  await page.getByRole('button', { name: 'Istorija', exact: true }).click();
  await expect(
    page
      .getByRole('region', { name: 'Istorija treninga' })
      .getByText('Propušteno'),
  ).toBeVisible();

  const buduci = page.locator('li').filter({
    has: page.locator('time[datetime="' + addDays(start, 2) + '"]'),
  });
  await buduci.getByRole('button', { name: /Lagano trčanje/ }).click();
  await detalji.getByRole('button', { name: 'Pomeri trening' }).click();
  await detalji.getByLabel('Novi datum').fill(addDays(start, 3));
  await detalji.getByRole('button', { name: 'Potvrdi pomeranje' }).click();
  await expect(buduci.getByText('Odmor')).toBeVisible();

  await page.getByRole('button', { name: 'Prilagodi plan' }).click();
  const izmene = page.getByRole('region', { name: 'Prilagodi plan' });
  await izmene.getByLabel('Ciljni tempo').fill('8');
  await izmene.getByRole('button', { name: 'Pregledaj izmene' }).click();
  await izmene.getByRole('button', { name: 'Potvrdi izmene' }).click();
  const pomereni = page.locator('li').filter({
    has: page.locator('time[datetime="' + addDays(start, 3) + '"]'),
  });
  await pomereni.getByRole('button', { name: /Lagano trčanje/ }).click();
  await expect(detalji.getByText(/9:00 min\/km/)).toBeVisible();
  await page.getByRole('button', { name: 'Mesec', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Mesec', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');

  const oporavak = await page.request.put('/api/dnevnik/oporavak', {
    data: { datum: start, san: 5, zamor: 8, osecaj: 3 },
  });
  expect(oporavak.ok()).toBe(true);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Razmotri dan odmora' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Otvori prilagođavanje plana' })
    .click();
  await izmene.getByRole('button', { name: 'Predloži dan odmora' }).click();
  await expect(izmene.getByText(/biće zamenjen odmorom/)).toBeVisible();
  await izmene.getByRole('button', { name: 'Potvrdi odmor' }).click();
  await expect(pomereni.getByText('Odmor')).toBeVisible();

  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole('button', { name: 'Mesec', exact: true }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
