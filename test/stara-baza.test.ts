import { test, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../server/db.js';

test('stari raspored i evidentirani rezultat prežive dve nadogradnje baze', () => {
  const dir = mkdtempSync(join(tmpdir(), 'maraton-test-'));
  const path = join(dir, 'plan.sqlite');
  try {
    const old = new DatabaseSync(path);
    try {
      old.exec(
        readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8'),
      );
      old.exec(`INSERT INTO planovi VALUES (1,'stari','Trka', '2026-12-30',5,'pocetni',3,'[1,3,5]',5,7,0,'2026-10-01','beograd');
        INSERT INTO treninzi VALUES (1,1,'2026-10-02',1,'Lagano trčanje',20,2,1,2.3,18,'trcanje');`);
    } finally {
      old.close();
    }
    for (let pass = 0; pass < 2; pass++) {
      const db = openDatabase(path);
      try {
        expect(
          db.prepare('SELECT ime, km_odjednom FROM planovi').get(),
        ).toEqual({ ime: 'Trka', km_odjednom: null });
        expect(
          db.prepare('SELECT stvarno_km, ciljni_tempo FROM treninzi').get(),
        ).toEqual({ stvarno_km: 2.3, ciljni_tempo: null });
        expect(db.prepare('PRAGMA user_version').get()).toEqual({
          user_version: 2,
        });
      } finally {
        db.close();
      }
    }
    expect(
      readdirSync(dir).filter((ime) => ime.includes('.pre-v0-')),
    ).toHaveLength(1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
