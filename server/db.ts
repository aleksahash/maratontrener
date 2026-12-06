import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { generatePlan } from '../shared/logic.js';
import type { PlanInput } from '../shared/logic.js';

export function openDatabase(filename: string) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!db.prepare('PRAGMA table_info(planovi)').all().some(column => column.name === 'km_odjednom'))
      db.exec('ALTER TABLE planovi ADD COLUMN km_odjednom REAL');
    if (!db.prepare('PRAGMA table_info(treninzi)').all().some(column => column.name === 'ciljni_tempo'))
      db.exec('ALTER TABLE treninzi ADD COLUMN ciljni_tempo INTEGER');
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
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
