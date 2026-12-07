import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('sistemska tema i ručni izbor važe na svim ekranima', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'tamna');
  await expect(
    page.getByRole('button', { name: 'Uključi svetlu temu' }),
  ).toBeVisible();

  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'svetla');
  await page.getByRole('button', { name: 'Uključi tamnu temu' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'tamna');
  expect(await page.evaluate(() => localStorage.getItem('maraton-tema'))).toBe(
    'tamna',
  );

  const profil = await page.request.post('/api/profil', {
    data: {
      radnja: 'registracija',
      ime: 'Trkač',
      email: randomUUID() + '@primer.rs',
      lozinka: randomUUID(),
    },
  });
  expect(profil.ok()).toBe(true);

  for (const putanja of [
    '/',
    '/prijava',
    '/dashboard',
    '/novi-plan',
    '/moj-plan',
    '/dnevnik',
    '/tempo',
    '/dokumenti',
    '/vreme',
  ]) {
    await page.goto(putanja);
    await expect(page.locator('html')).toHaveAttribute('data-tema', 'tamna');
    await expect(
      page.getByRole('button', { name: 'Uključi svetlu temu' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const pozadina = await page
      .locator('body')
      .evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(pozadina, putanja).toBe('rgb(16, 27, 23)');
    const izvestaj = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect
      .soft(
        izvestaj.violations.map((greska) => ({
          pravilo: greska.id,
          elementi: greska.nodes.map((cvor) => cvor.target),
        })),
        putanja,
      )
      .toEqual([]);
  }

  await page.setViewportSize({ width: 375, height: 850 });
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Uključi svetlu temu' }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole('button', { name: 'Uključi svetlu temu' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'svetla');
});
