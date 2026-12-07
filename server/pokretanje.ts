import { closeSync, existsSync, openSync, readSync } from 'node:fs';
import { isAbsolute } from 'node:path';

type Okruzenje = Record<string, string | undefined>;

function postojecaBaza(putanja: string) {
  if (!existsSync(putanja)) return false;
  const fajl = openSync(putanja, 'r');
  try {
    const zaglavlje = Buffer.alloc(16);
    return (
      readSync(fajl, zaglavlje, 0, 16, 0) === 16 &&
      zaglavlje.toString() === 'SQLite format 3\0'
    );
  } finally {
    closeSync(fajl);
  }
}

export function podesavanja(okruzenje: Okruzenje = process.env) {
  const produkcija = okruzenje.NODE_ENV === 'production';
  const baza = okruzenje.DB_PATH ?? 'data/maraton.sqlite';
  const posrednik = okruzenje.TRUST_PROXY;
  const adresaBaze = okruzenje.DATABASE_URL?.trim() || undefined;
  if (adresaBaze && !/^postgres(?:ql)?:\/\//.test(adresaBaze))
    throw new Error('DATABASE_URL mora biti Postgres adresa.');
  if (produkcija) {
    if (!adresaBaze && !isAbsolute(baza))
      throw new Error('DB_PATH mora biti apsolutna putanja u produkciji.');
    if (!posrednik || ['true', '1', '*'].includes(posrednik))
      throw new Error(
        'TRUST_PROXY mora navesti adresu ili opseg pouzdanog HTTPS posrednika.',
      );
    if (!adresaBaze && existsSync(baza) && !postojecaBaza(baza))
      throw new Error('Produkcijska baza nije ispravna SQLite datoteka.');
    if (!adresaBaze && !existsSync(baza) && okruzenje.CREATE_DB !== '1')
      throw new Error(
        'Produkcijska baza ne postoji. Za prvo pokretanje postavi CREATE_DB=1.',
      );
  }
  return {
    produkcija,
    baza,
    ...(adresaBaze ? { adresaBaze } : {}),
    posrednik,
    bezbedanKolacic: produkcija || okruzenje.SECURE_COOKIE === '1',
  };
}
