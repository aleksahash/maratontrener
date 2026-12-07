import { DatabaseSync } from 'node:sqlite';
import type { SQLInputValue } from 'node:sqlite';
import { postgres } from '../server/veza.js';

const putanja = process.argv[2];
const adresa = process.env.DATABASE_URL;
if (!putanja || !adresa)
  throw new Error('Zadaj putanju SQLite baze i postavi DATABASE_URL.');

const tabele = [
  ['korisnici', 'id korisnicko_ime lozinka_hash email ime'],
  [
    'planovi',
    'id vlasnik ime datum_trke distanca nivo dana_nedeljno dani dugi_dan tempo baza_km pocetak grad km_odjednom',
  ],
  [
    'treninzi',
    'id plan_id datum nedelja tip trajanje plan_km zavrsen stvarno_km stvarno_min opcija ciljni_tempo napor rucni_termin',
  ],
  ['oporavak', 'korisnik_id datum san zamor osecaj'],
  ['postavke_dnevnika', 'korisnik_id okrepa lista_trke'],
] as const;

const izvor = new DatabaseSync(putanja, { readOnly: true });
try {
  const cilj = await postgres(adresa, process.env.SUPABASE_CA_FILE);
  try {
    izvor.exec('BEGIN');
    const brojevi = await cilj.transakcija(async (db) => {
      await db
        .prepare(
          'LOCK TABLE korisnici, planovi, treninzi, oporavak, postavke_dnevnika IN SHARE ROW EXCLUSIVE MODE',
        )
        .run();
      const rezultat: Record<string, number> = {};
      for (const [tabela, polja] of tabele) {
        const postoji = await db
          .prepare(`SELECT 1 FROM ${tabela} LIMIT 1`)
          .get();
        if (postoji)
          throw new Error('Prenos je namenjen praznoj Supabase bazi.');
        const prisutna = new Set(
          izvor
            .prepare(`PRAGMA table_info(${tabela})`)
            .all()
            .map((k) => k.name),
        );
        const kolone = polja.split(' ').filter((k) => prisutna.has(k));
        if (!kolone.length) continue;
        const redovi = izvor
          .prepare(`SELECT ${kolone.join(', ')} FROM ${tabela}`)
          .all();
        const zagrade = '(' + kolone.map(() => '?').join(', ') + ')';
        for (let i = 0; i < redovi.length; i += 100) {
          const grupa = redovi.slice(i, i + 100);
          const vrednosti: SQLInputValue[] = grupa.flatMap((red) =>
            kolone.map((k) => red[k]),
          );
          await db
            .prepare(
              `INSERT INTO ${tabela} (${kolone.join(', ')}) VALUES ${grupa.map(() => zagrade).join(', ')}`,
            )
            .run(...vrednosti);
        }
        if (kolone.includes('id') && redovi.length) {
          const poslednji = redovi.reduce(
            (id, red) => Math.max(id, Number(red.id)),
            0,
          );
          if (!Number.isInteger(poslednji) || poslednji >= 2147483647)
            throw new Error('ID iz SQLite baze je izvan podržanog opsega.');
          await db
            .prepare(
              `ALTER TABLE ${tabela} ALTER COLUMN id RESTART WITH ${poslednji + 1}`,
            )
            .run();
        }
        rezultat[tabela] = redovi.length;
      }
      return rezultat;
    });
    console.log('Preneti redovi:', brojevi);
  } finally {
    await cilj.close();
  }
} finally {
  izvor.close();
}
