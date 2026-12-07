import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { addDays, today, weekday } from '../shared/logic.js';

test('prognoza povezuje mesto, sate i preporuku za trčanje', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const prviDan = today();
  const drugiDan = addDays(prviDan, 1);
  await page.route('https://api.open-meteo.com/v1/forecast**', async (ruta) => {
    await ruta.fulfill({
      json: {
        timezone: 'Europe/Belgrade',
        current: {
          time: prviDan + 'T08:00',
          temperature_2m: 8,
          apparent_temperature: 6,
          relative_humidity_2m: 70,
          precipitation: 5,
          weather_code: 63,
          wind_speed_10m: 12,
          wind_direction_10m: 90,
          wind_gusts_10m: 17,
        },
        hourly: {
          time: [prviDan + 'T09:00', prviDan + 'T17:00', drugiDan + 'T09:00'],
          temperature_2m: [9, 8, 10],
          apparent_temperature: [7, 6, 8],
          relative_humidity_2m: [70, 65, 60],
          precipitation_probability: [90, 10, 5],
          precipitation: [5, 0, 0],
          wind_speed_10m: [12, 8, 7],
          wind_direction_10m: [90, 80, 70],
          wind_gusts_10m: [17, 12, 10],
          uv_index: [1, 0, 1],
          weather_code: [63, 3, 2],
        },
        daily: {
          time: [prviDan, drugiDan],
          weather_code: [63, 2],
          temperature_2m_min: [4, 5],
          temperature_2m_max: [10, 12],
          precipitation_probability_max: [90, 5],
          precipitation_sum: [5, 0],
          sunrise: [prviDan + 'T07:00', drugiDan + 'T07:00'],
          sunset: [prviDan + 'T16:00', drugiDan + 'T16:00'],
          uv_index_max: [2, 2],
        },
      },
    });
  });
  await page.route(
    'https://geocoding-api.open-meteo.com/v1/search**',
    async (ruta) => {
      await ruta.fulfill({
        json: {
          results: [
            {
              name: 'Niš',
              latitude: 43.32,
              longitude: 21.9,
              timezone: 'Europe/Belgrade',
              country_code: 'RS',
            },
          ],
        },
      });
    },
  );
  const prijava = await page.request.post('/api/profil', {
    data: {
      radnja: 'registracija',
      ime: 'Trkač',
      email: randomUUID() + '@primer.rs',
      lozinka: randomUUID(),
    },
  });
  expect(prijava.ok()).toBe(true);
  const dani = [0, 1, 2].map((razmak) => weekday(addDays(prviDan, razmak)));
  const plan = await page.request.post('/api/planovi', {
    data: {
      ime: 'Plan za prognozu',
      datum_trke: addDays(prviDan, 70),
      distanca: 5,
      nivo: 'pocetni',
      tempo: 7,
      km_odjednom: 4,
      dani,
      dugi_dan: dani[2],
    },
  });
  expect(plan.ok()).toBe(true);
  const greske: string[] = [];
  page.on('pageerror', (greska) => greske.push(greska.message));
  await page.goto('/vreme');
  await expect(
    page.getByRole('heading', { name: 'Vreme za trčanje' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('navigation', { name: 'Glavna navigacija' })
      .getByRole('link', { name: 'Vreme za trčanje' }),
  ).toBeInViewport();
  await expect(
    page.getByRole('heading', { name: 'Razmotri trening u zatvorenom' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Otvori plan' })).toBeVisible();
  await expect(page.getByText('Povoljniji termin:')).toContainText('17:00');
  await page.getByLabel('Pretraži mesto za trening').fill('Niš');
  await page.getByRole('button', { name: 'Pronađi' }).click();
  await page.getByRole('button', { name: /Niš/ }).last().click();
  await expect(
    page.getByRole('heading', { name: 'Trenutno u mestu Niš' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Trenutno u mestu Niš' }),
  ).toBeVisible();
  await page.goto('/moj-plan');
  await page
    .locator('li[data-danas="true"]')
    .getByRole('button')
    .first()
    .click();
  await expect(
    page.getByRole('heading', { name: 'Prognoza za trening' }),
  ).toBeVisible();
  await expect(page.getByText('Niš', { exact: true })).toBeVisible();
  await page.goto('/vreme');
  await expect(
    page.getByRole('heading', { name: 'Trenutno u mestu Niš' }),
  ).toBeVisible();
  const prekrsaji = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(prekrsaji.violations.map((stavka) => stavka.id)).toEqual([]);
  expect(greske).toEqual([]);
});
