import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { addDays, today } from '../shared/logic.js';

test('naslovni video se pušta u vidnom polju i ponavlja', async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () {
      this.setAttribute('data-play-requested', 'true');
      Object.defineProperty(this, 'paused', { configurable: true, value: false });
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () {
      this.setAttribute('data-pause-requested', 'true');
      Object.defineProperty(this, 'paused', { configurable: true, value: true });
    };
  });

  await page.goto('/');
  const video = page.locator('video.korak-film');
  await expect(video).toHaveJSProperty('muted', true);
  await expect(video).toHaveAttribute('loop', '');
  await expect(video).toHaveAttribute('playsinline', '');
  expect(await video.getAttribute('controls')).toBeNull();
  expect(await video.getAttribute('data-play-requested')).toBeNull();

  await video.scrollIntoViewIfNeeded();
  await expect(video).toHaveAttribute('data-play-requested', 'true');
  await video.evaluate((element) =>
    element.removeAttribute('data-pause-requested'),
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(video).toHaveAttribute('data-pause-requested', 'true');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await video.evaluate((element) =>
    element.removeAttribute('data-play-requested'),
  );
  await video.scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  expect(await video.getAttribute('data-play-requested')).toBeNull();
});

test('uz smanjeno kretanje snimak može ručno da se pusti i pauzira', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const pusti = page.getByRole('button', { name: 'Pusti snimak' });
  const video = page.locator('video.korak-film');
  await pusti.scrollIntoViewIfNeeded();
  await expect(video).toHaveJSProperty('paused', true);

  await pusti.click();
  const pauziraj = page.getByRole('button', { name: 'Pauziraj snimak' });
  await expect(pauziraj).toBeVisible();
  await expect
    .poll(() => video.evaluate((element) => element.currentTime))
    .toBeGreaterThan(0.1);

  await pauziraj.click();
  await expect(video).toHaveJSProperty('paused', true);
  await expect(pusti).toBeFocused();
});

test('mobilni meni, česta pitanja i prenos distance i vremena u kalkulator', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 850 });
  await page.goto('/');
  const meni = page.getByRole('button', { name: 'Meni', exact: true });
  await meni.focus();
  await page.keyboard.press('Enter');
  await expect(meni).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Izaberi distancu', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(meni).toBeFocused();
  await expect(meni).toHaveAttribute('aria-expanded', 'false');
  await meni.click();
  await page
    .getByRole('navigation', { name: 'Glavna navigacija' })
    .getByRole('link', { name: 'Česta pitanja' })
    .click();
  await expect(page).toHaveURL(/#pitanja$/);
  await expect(meni).toHaveAttribute('aria-expanded', 'false');
  await page.getByText('Da li mi je potreban nalog?', { exact: true }).click();
  await expect(
    page.getByText(
      /Za čuvanje plana, rezultata i oporavka potrebna je prijava/,
    ),
  ).toBeVisible();
  await page.getByRole('button', { name: /21,1 km Polumaraton/ }).click();
  const vreme = page.locator('#brzo-vreme');
  await vreme.fill('1:45:29');
  await expect(page.getByText('5:00 min/km', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Pogledaj sva međuvremena' }).click();
  await expect(
    page.getByRole('combobox', { name: 'Distanca', exact: true }),
  ).toHaveValue('21.0975');
  await expect(page.getByLabel('Ciljno vreme')).toHaveValue('1:45:29');
});

test('javni prikaz, registracija, odjava i povratak prijavom e-poštom', async ({
  page,
}) => {
  const email = 'prijava-' + randomUUID() + '@primer.rs';
  const lozinka = 'lozinka-' + randomUUID();

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: /Od prvog koraka do cilja/ }),
  ).toBeVisible();
  const napredak = page.getByRole('button', { name: 'Napredak', exact: true });
  await napredak.click();
  await expect(napredak).toHaveAttribute('aria-pressed', 'true');
  await page
    .getByRole('link', { name: 'Napravi plan', exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/prijava\?mode=registracija$/);
  await page.getByLabel('Ime', { exact: true }).fill('Jovana');
  await page.getByLabel('Adresa e-pošte').fill(email);
  await page.getByLabel('Lozinka', { exact: true }).fill(lozinka);
  await page.getByLabel('Potvrdi lozinku').fill(lozinka);
  await page.getByRole('button', { name: 'Napravi nalog' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole('heading', { name: 'Zdravo, Jovana.' }),
  ).toBeVisible();
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Napravi plan', exact: true })
    .click();
  await expect(page).toHaveURL(/\/novi-plan$/);
  await expect(
    page.getByRole('heading', { name: 'Novi plan treninga' }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Moj nalog', exact: true }).click();
  await page.getByRole('button', { name: 'Odjavi se' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole('link', { name: 'Prijava', exact: true }),
  ).toBeVisible();

  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/prijava\?povratak=%2Fdashboard$/);
  await page.getByLabel('Adresa e-pošte').fill(email);
  await page.getByLabel('Lozinka', { exact: true }).fill(lozinka);
  await page.getByRole('button', { name: 'Prijavi se', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole('heading', { name: 'Zdravo, Jovana.' }),
  ).toBeVisible();
});

test('javni tempo izračunava prolaze i plan unosa funkcioniše bez naloga', async ({
  page,
}) => {
  await page.goto('/tempo');
  await expect(
    page.getByRole('heading', { name: 'Trkački alati' }),
  ).toBeVisible();
  await page
    .getByRole('combobox', { name: 'Distanca', exact: true })
    .selectOption('10');
  await page.getByLabel('Ciljno vreme').fill('50:00');

  const prolazi = page.getByRole('table');
  await expect(prolazi.getByRole('row')).toHaveCount(11);
  await expect(
    prolazi.getByRole('row', { name: '5 km 5:00 25:00' }),
  ).toBeVisible();
  await expect(
    prolazi.getByRole('row', { name: 'Cilj · 10 km 5:00 50:00' }),
  ).toBeVisible();
  await expect(page.getByText('8:03', { exact: true })).toBeVisible();

  await page
    .getByRole('combobox', { name: /Strategija tempa/ })
    .selectOption('brza-druga');
  await expect(
    prolazi.getByRole('row', { name: '5 km 5:06 25:30' }),
  ).toBeVisible();
  await expect(
    prolazi.getByRole('row', { name: 'Cilj · 10 km 4:54 50:00' }),
  ).toBeVisible();

  const tempo = page.getByRole('tab', { name: 'Tempo i prolazi' });
  await tempo.focus();
  await tempo.press('ArrowRight');
  await expect(
    page.getByRole('tab', { name: 'Plan tečnosti i energije' }),
  ).toBeFocused();
  await expect(
    page.getByRole('heading', { name: 'Raspored podsetnika' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Sačuvaj plan unosa' }),
  ).toHaveCount(0);
});

test('prijavljeni korisnik čuva plan unosa i oporavak i vidi ih posle ponovnog učitavanja', async ({
  page,
}) => {
  const profil = await page.request.post('/api/profil', {
    data: {
      radnja: 'registracija',
      ime: 'Trkač',
      email: randomUUID() + '@primer.rs',
      lozinka: randomUUID(),
    },
  });
  expect(profil.ok()).toBe(true);

  await page.goto('/tempo');
  await page.getByRole('tab', { name: 'Plan tečnosti i energije' }).click();
  await page.getByLabel('Planirano trajanje (min)', { exact: true }).fill('61');
  await page.getByLabel('Tečnost na svakih (min)', { exact: true }).fill('15');
  await page.getByLabel('Energija na svakih (min)', { exact: true }).fill('30');
  await expect(
    page.getByRole('row', { name: '30:00 Tečnost i energija' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Sačuvaj plan unosa' }).click();
  await expect(page.getByRole('status')).toHaveText('Plan unosa je sačuvan.');
  await page.reload();
  await page.getByRole('tab', { name: 'Plan tečnosti i energije' }).click();
  await expect(
    page.getByLabel('Planirano trajanje (min)', { exact: true }),
  ).toHaveValue('61');
  await expect(
    page.getByLabel('Tečnost na svakih (min)', { exact: true }),
  ).toHaveValue('15');
  await expect(
    page.getByLabel('Energija na svakih (min)', { exact: true }),
  ).toHaveValue('30');

  await page.getByRole('link', { name: 'Dnevnik', exact: true }).click();
  await page.getByRole('link', { name: 'Oporavak i napor' }).click();
  await page.getByLabel('Sati sna').fill('7.5');
  await page.getByLabel(/Zamor \(1 blag/).fill('3');
  await page.getByLabel(/Osećaj oporavljenosti/).fill('8');
  await page.getByRole('button', { name: 'Sačuvaj unos' }).click();
  const unos = page.getByRole('row').filter({ hasText: '7,5 h' });
  await expect(unos).toContainText('3/10');
  await expect(unos).toContainText('8/10');
  await page.reload();
  await expect(unos).toBeVisible();
});

test('dan trke prikazuje prolaze i čuva zajedničku listu pripreme', async ({
  page,
}) => {
  const profil = await page.request.post('/api/profil', {
    data: {
      radnja: 'registracija',
      ime: 'Trkač',
      email: randomUUID() + '@primer.rs',
      lozinka: randomUUID(),
    },
  });
  expect(profil.ok()).toBe(true);

  const plan = await page.request.post('/api/planovi', {
    data: {
      datum_trke: addDays(today(), 120),
      distanca: 10,
      nivo: 'pocetni',
      tempo: 6,
      km_odjednom: 4,
      dani: [1, 3, 6],
      dugi_dan: 6,
    },
  });
  expect(plan.ok()).toBe(true);

  await page.goto('/dan-trke');
  await expect(
    page.getByRole('heading', { name: 'Dan trke', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: '10 km' })).toBeVisible();
  await page.getByLabel('Vreme starta').fill('08:15');
  await expect(page.getByText('08:35', { exact: true })).toBeVisible();
  await expect(page.getByText('08:50', { exact: true })).toBeVisible();
  await expect(page.getByRole('row', { name: '5 km 30:00 08:45' })).toBeVisible();
  await expect(
    page.getByRole('row', { name: 'Cilj · 10 km 1:00:00 09:15' }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Izmeni plan unosa' }).click();
  await expect(page).toHaveURL(/\/tempo\?alat=okrepa$/);
  await expect(
    page.getByRole('tab', { name: 'Plan tečnosti i energije' }),
  ).toHaveAttribute('aria-selected', 'true');
  await page.goto('/dan-trke');

  const stavka = page.getByRole('button', { name: 'Preuzmi startni broj' });
  await stavka.click();
  await expect(stavka).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('status')).toHaveText('Lista je sačuvana.');

  await page.getByRole('link', { name: 'Otvori listu u Dnevniku' }).click();
  await expect(page).toHaveURL(/\/dnevnik#trka$/);
  await expect(
    page.getByRole('button', { name: 'Preuzmi startni broj' }),
  ).toHaveAttribute('aria-pressed', 'true');
});
