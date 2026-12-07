import { expect, test } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { podesavanja } from '../server/pokretanje.js';

test('produkcija zahteva postojeću apsolutnu bazu i poznatog posrednika', () => {
  const direktorijum = mkdtempSync(join(tmpdir(), 'maraton-pokretanje-'));
  const baza = join(direktorijum, 'treninzi.sqlite');
  try {
    expect(() =>
      podesavanja({
        NODE_ENV: 'production',
        DB_PATH: 'data/maraton.sqlite',
        TRUST_PROXY: 'loopback',
      }),
    ).toThrow(/apsolutna/);
    expect(() =>
      podesavanja({
        NODE_ENV: 'production',
        DB_PATH: baza,
        TRUST_PROXY: 'loopback',
      }),
    ).toThrow(/postoji/);
    expect(() =>
      podesavanja({ NODE_ENV: 'production', DB_PATH: baza, CREATE_DB: '1' }),
    ).toThrow(/TRUST_PROXY/);
    const db = new DatabaseSync(baza);
    db.exec('PRAGMA user_version = 1');
    db.close();
    expect(
      podesavanja({
        NODE_ENV: 'production',
        DB_PATH: baza,
        TRUST_PROXY: 'loopback',
      }),
    ).toMatchObject({
      produkcija: true,
      baza,
      posrednik: 'loopback',
      bezbedanKolacic: true,
    });
  } finally {
    rmSync(direktorijum, { recursive: true, force: true });
  }
});

test('produkcija sa PostgreSQL adresom može da radi bez SQLite datoteke', () => {
  const adresaBaze = 'postgresql://localhost/maratontrener';
  expect(
    podesavanja({
      NODE_ENV: 'production',
      DATABASE_URL: adresaBaze,
      TRUST_PROXY: 'loopback',
    }),
  ).toMatchObject({ adresaBaze, bezbedanKolacic: true });
  expect(() => podesavanja({ DATABASE_URL: 'https://primer.rs' })).toThrow(
    'Postgres',
  );
});
