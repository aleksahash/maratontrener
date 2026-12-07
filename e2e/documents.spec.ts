import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('lokalni dokumenti prikazuju DOCX, Markdown i PDF', async ({ page }) => {
  await page.setContent(
    '<h1>Prva strana</h1><div style="break-before: page"><h1>Druga strana</h1></div>',
  );
  const pdf = await page.pdf({ format: 'A4' });
  const registered = await page.request.post('/api/profil', {
    data: {
      radnja: 'registracija',
      ime: 'Trkač',
      email: randomUUID() + '@primer.rs',
      lozinka: randomUUID(),
    },
  });
  expect(registered.ok()).toBe(true);
  await page.goto('/dokumenti');
  const input = page.getByLabel('Otvori dokument');
  await input.setInputFiles('test/fixtures/oporavak.docx');
  await expect(page.getByText('Lagano trcanje posle odmora.')).toBeVisible();
  await input.setInputFiles({
    name: 'tempo.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('# Tempo trening'),
  });
  await expect(
    page.getByRole('heading', { name: 'Tempo trening' }),
  ).toBeVisible();
  await input.setInputFiles({
    name: 'plan.pdf',
    mimeType: 'application/pdf',
    buffer: pdf,
  });
  await expect(page.getByText('Strana 1 od 2')).toBeVisible();
  await expect(page.getByRole('img', { name: 'PDF strana 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Sledeća strana' }).click();
  await expect(page.getByText('Strana 2 od 2')).toBeVisible();
  await page.getByText('Pročitaj tekst strane').click();
  await expect(page.getByText('Druga strana', { exact: true })).toBeVisible();
});
