import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from 'vitest';
import { makeServer } from '../server/index.js';
import { openDatabase } from '../server/db.js';

test('HTTPS posrednik čuva adresu korisnika, sesiju i više istovremenih prijava', async ({
  onTestFinished,
}) => {
  const db = openDatabase(':memory:');
  const server = makeServer(db, undefined, {
    produkcija: true,
    posrednik: 'loopback',
    baza: ':memory:',
    bezbedanKolacic: true,
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  onTestFinished(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  });
  const adresa = server.address();
  if (!adresa || typeof adresa === 'string') throw new Error('Nema porta.');
  const url = `http://127.0.0.1:${adresa.port}/api/profil`;
  const registruj = (
    redni: number,
    protokol = 'https',
    origin?: string,
    lozinka = 'lozinka-za-proveru',
  ) =>
    fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': protokol,
        'X-Forwarded-For': `198.51.100.${redni}`,
        ...(origin ? { Origin: origin } : {}),
      },
      body: JSON.stringify({
        radnja: 'registracija',
        korisnicko_ime: `trkač-${redni}`.replace('č', 'c'),
        lozinka,
      }),
    });
  expect((await registruj(1, 'http')).status).toBe(400);
  expect((await registruj(1, 'https', 'https://drugi.primer.rs')).status).toBe(
    403,
  );
  const odgovori = await Promise.all(
    [1, 2, 3, 4].map((redni) => registruj(redni)),
  );
  expect(odgovori.map((odgovor) => odgovor.status)).toEqual([
    200, 200, 200, 200,
  ]);
  for (const odgovor of odgovori)
    expect(odgovor.headers.get('set-cookie')).toContain('Secure');
  for (let redni = 10; redni < 23; redni++)
    expect((await registruj(redni, 'https', undefined, 'kratka')).status).toBe(
      422,
    );
  for (let pokusaj = 0; pokusaj < 13; pokusaj++) {
    const odgovor = await registruj(50, 'https', undefined, 'kratka');
    expect(odgovor.status).toBe(pokusaj === 12 ? 429 : 422);
  }
});
