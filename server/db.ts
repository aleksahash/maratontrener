import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { generatePlan } from '../shared/logic.js';
import type { PlanInput } from '../shared/logic.js';

export function openDatabase(filename: string) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  try {
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
    db.exec('BEGIN IMMEDIATE');
    db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
    if (!db.prepare('PRAGMA table_info(planovi)').all().some(column => column.name === 'km_odjednom'))
      db.exec('ALTER TABLE planovi ADD COLUMN km_odjednom REAL');
    const trainingColumns = db.prepare('PRAGMA table_info(treninzi)').all();
    if (!trainingColumns.some(column => column.name === 'ciljni_tempo'))
      db.exec('ALTER TABLE treninzi ADD COLUMN ciljni_tempo INTEGER');
    if (!trainingColumns.some(column => column.name === 'napor'))
      db.exec('ALTER TABLE treninzi ADD COLUMN napor INTEGER');
    if (!trainingColumns.some(column => column.name === 'rucni_termin'))
      db.exec('ALTER TABLE treninzi ADD COLUMN rucni_termin INTEGER NOT NULL DEFAULT 0');
    const userColumns = db.prepare('PRAGMA table_info(korisnici)').all();
    if (!userColumns.some(column => column.name === 'email'))
      db.exec('ALTER TABLE korisnici ADD COLUMN email TEXT');
    if (!userColumns.some(column => column.name === 'ime'))
      db.exec('ALTER TABLE korisnici ADD COLUMN ime TEXT');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS korisnici_email ON korisnici(email)');
    db.exec('COMMIT');
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    db.close();
    throw error;
  }
  return db;
}

export function savePlan(db: DatabaseSync, owner: string, plan: PlanInput) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO planovi (vlasnik, ime, datum_trke, distanca, nivo, dana_nedeljno, dani, dugi_dan, tempo, baza_km, pocetak, grad, km_odjednom)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'beograd', ?)
    `).run(owner, plan.ime, plan.datum_trke, plan.distanca, plan.nivo, plan.dani.length,
      JSON.stringify(plan.dani), plan.dugi_dan, plan.tempo, plan.pocetak, plan.km_odjednom);
    const insert = db.prepare('INSERT INTO treninzi (plan_id, datum, nedelja, tip, trajanje, plan_km, ciljni_tempo) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const item of generatePlan(plan)) {
      insert.run(lastInsertRowid, item.datum, item.nedelja, item.tip, item.trajanje, item.plan_km, item.ciljni_tempo);
    }
    db.exec('COMMIT');
    return Number(lastInsertRowid);
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
