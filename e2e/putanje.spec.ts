import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { SVE_PUTANJE } from '../shared/putanje.js';

test('svaka javna putanja radi pri direktnom otvaranju', async ({ page }) => {
  const profil = await page.request.post('/api/profil', {
    data: {
      radnja: 'registracija',
      ime: 'Trkač',
      email: randomUUID() + '@primer.rs',
      lozinka: randomUUID(),
    },
  });
  expect(profil.ok()).toBe(true);
  for (const putanja of SVE_PUTANJE) {
    const odgovor = await page.goto(putanja);
    expect(odgovor?.status(), putanja).toBe(200);
    await expect(
      page.getByRole('heading', { level: 1 }).first(),
      putanja,
    ).toBeVisible();
  }
});

test('uklonjena stranica dokumenata nije dostupna', async ({ page }) => {
  await page.goto('/dokumenti');
  await expect(
    page.getByRole('heading', { name: 'Stranica nije pronađena' }),
  ).toBeVisible();
});
