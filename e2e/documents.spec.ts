import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('lokalni dokumenti prikazuju DOCX i Markdown', async ({ page }) => {
  const registered = await page.request.post('/api/profil', { data: {
    radnja: 'registracija', korisnicko_ime: 'dok-' + randomUUID().slice(0, 18), lozinka: randomUUID(),
  } });
  expect(registered.ok()).toBe(true);
  await page.goto('/dokumenti');
  const input = page.getByLabel('Otvori dokument');
  await input.setInputFiles('test/fixtures/oporavak.docx');
  await expect(page.getByText('Lagano trcanje posle odmora.')).toBeVisible();
  await input.setInputFiles({ name: 'tempo.md', mimeType: 'text/markdown', buffer: Buffer.from('# Tempo trening') });
  await expect(page.getByRole('heading', { name: 'Tempo trening' })).toBeVisible();
});
