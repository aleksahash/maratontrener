import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const width of [375, 1280]) {
  test('Navigacija, obrazac i pristupačnost na širini ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route('https://api.open-meteo.com/**', route => route.abort());
    const registered = await page.request.post('/api/profil', { data: {
      radnja: 'registracija', korisnicko_ime: 'axe-' + randomUUID().slice(0, 18), lozinka: randomUUID(),
    } });
    expect(registered.ok()).toBe(true);
    for (const [path, title] of [['/', 'Početna'], ['/dashboard', 'Pregled'], ['/novi-plan', 'Novi plan'], ['/moj-plan', 'Moj plan'], ['/dokumenti', 'Dokumenti'], ['/tempo', 'Kalkulator tempa']]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page).toHaveTitle(new RegExp(title));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const report = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(report.violations).toEqual([]);
    }
    await page.goto('/novi-plan');
    await page.getByRole('button', { name: 'Napravi plan' }).click();
    await expect(page.getByRole('alert')).toBeFocused();
    await page.goto('/nalog');
    await expect(page).toHaveURL(/\/prijava$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
}
