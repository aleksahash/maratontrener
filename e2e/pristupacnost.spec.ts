import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function proveriStranicu(page: Page, oznaka: string) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect
    .soft(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      oznaka + ' horizontalni preliv',
    )
    .toBe(true);
  const izvestaj = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect
    .soft(
      izvestaj.violations.map((prekrsaj) => ({
        pravilo: prekrsaj.id,
        elementi: prekrsaj.nodes.map((cvor) => cvor.target),
      })),
      oznaka,
    )
    .toEqual([]);
}

for (const [naziv, width] of [
  ['telefon', 375],
  ['tablet', 768],
  ['desktop', 1440],
] as const) {
  test('Navigacija i pristupačnost na uređaju ' + naziv, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });

    for (const putanja of ['/', '/prijava', '/tempo']) {
      await page.goto(putanja);
      if (putanja === '/prijava')
        await expect(page.getByLabel('Adresa e-pošte')).toBeVisible();
      await proveriStranicu(page, putanja);
    }

    const profil = await page.request.post('/api/profil', {
      data: {
        radnja: 'registracija',
        ime: 'Axe test',
        email: randomUUID() + '@primer.rs',
        lozinka: randomUUID(),
      },
    });
    expect(profil.ok()).toBe(true);

    for (const [putanja, naslov] of [
      ['/dashboard', 'Zdravo, Axe test.'],
      ['/novi-plan', 'Novi plan treninga'],
      ['/moj-plan', 'Moj plan'],
      ['/dokumenti', 'Beležnica'],
      ['/dnevnik#oporavak', 'Dnevnik'],
      ['/tempo', 'Trkački alati'],
    ]) {
      await page.goto(putanja);
      await expect(
        page.getByRole('heading', { name: naslov, level: 1 }),
      ).toBeVisible();
      if (putanja === '/dnevnik#oporavak')
        await expect(page.getByLabel('Sati sna')).toBeVisible();
      if (putanja === '/tempo') {
        await page.getByRole('tab', { name: 'Plan okrepe' }).click();
        await expect(
          page.getByRole('button', { name: 'Sačuvaj plan okrepe' }),
        ).toBeEnabled();
      }
      await proveriStranicu(page, putanja);
    }

    await page.goto('/novi-plan');
    await page.getByRole('button', { name: 'Nastavi', exact: true }).click();
    await expect(page.getByRole('alert')).toBeFocused();
  });
}
