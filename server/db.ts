import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes } from 'node:crypto';
import { generatePlan } from '../shared/logic.js';
import type { Baza, Upiti } from './veza.js';
import type { PlanInput } from '../shared/logic.js';

export function openDatabase(filename: string) {
  const postojeca =
    filename !== ':memory:' &&
    existsSync(filename) &&
    statSync(filename).size > 0;
  if (filename !== ':memory:')
    mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  try {
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
    const verzija = Number(
      db.prepare('PRAGMA user_version').get()?.user_version,
    );
    if (verzija > 2)
      throw new Error('Baza je novija od ove verzije aplikacije.');
    if (verzija < 2 && postojeca) {
      const kopija = `${filename}.pre-v${verzija}-${randomBytes(4).toString('hex')}.sqlite`;
      db.prepare('VACUUM INTO ?').run(kopija);
    }
    db.exec('BEGIN IMMEDIATE');
    if (verzija < 1) {
      db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
      db.exec('PRAGMA user_version = 1');
    }
    if (verzija < 2) {
      const dodaj = (tabela: string, kolona: string, definicija: string) => {
        if (
          !db
            .prepare(`PRAGMA table_info(${tabela})`)
            .all()
            .some((red) => red.name === kolona)
        )
          db.exec(`ALTER TABLE ${tabela} ADD COLUMN ${kolona} ${definicija}`);
      };
      dodaj('planovi', 'km_odjednom', 'REAL');
      dodaj('treninzi', 'ciljni_tempo', 'INTEGER');
      dodaj('treninzi', 'napor', 'INTEGER');
      dodaj('treninzi', 'rucni_termin', 'INTEGER NOT NULL DEFAULT 0');
      dodaj('korisnici', 'email', 'TEXT');
      dodaj('korisnici', 'ime', 'TEXT');
      db.exec(
        'CREATE UNIQUE INDEX IF NOT EXISTS korisnici_email ON korisnici(email)',
      );
      db.exec('PRAGMA user_version = 2');
    }
    db.exec('COMMIT');
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    db.close();
    throw error;
  }
  return db;
}

export async function savePlan(db: Baza, owner: string, plan: PlanInput) {
  return db.transakcija(async (upiti) => {
    const red = await upiti
      .prepare(
        `INSERT INTO planovi (vlasnik, ime, datum_trke, distanca, nivo, dana_nedeljno, dani,
        dugi_dan, tempo, baza_km, pocetak, grad, km_odjednom)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'beograd', ?) RETURNING id`,
      )
      .get<{ id: number }>(
        owner,
        plan.ime,
        plan.datum_trke,
        plan.distanca,
        plan.nivo,
        plan.dani.length,
        JSON.stringify(plan.dani),
        plan.dugi_dan,
        plan.tempo,
        plan.pocetak,
        plan.km_odjednom,
      );
    if (!red) throw new Error('Plan nije sačuvan.');
    await upisiTreninge(upiti, red.id, generatePlan(plan));
    return red.id;
  });
}

export async function upisiTreninge(
  db: Upiti,
  planId: number,
  treninzi: ReturnType<typeof generatePlan>,
) {
  if (!treninzi.length) return;
  const vrednosti = treninzi.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(', ');
  await db
    .prepare(
      `INSERT INTO treninzi (plan_id, datum, nedelja, tip, trajanje, plan_km, ciljni_tempo)
      VALUES ${vrednosti}`,
    )
    .run(
      ...treninzi.flatMap((t) => [
        planId,
        t.datum,
        t.nedelja,
        t.tip,
        t.trajanje,
        t.plan_km,
        t.ciljni_tempo,
      ]),
    );
}
