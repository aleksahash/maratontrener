import type { DatabaseSync } from 'node:sqlite';
import type { Plan, Training } from '../shared/contracts.js';
import {
  daysBetween,
  generatePlan,
  LEVELS,
  RACES,
  today,
  validDate,
} from '../shared/logic.js';

export function prilagodi(
  db: DatabaseSync,
  readPlan: () => Omit<Plan, 'treninzi'>,
  input: Record<string, unknown>,
  fail: (status: number, message: string) => never,
) {
  db.exec('BEGIN IMMEDIATE');
  try {
    updatePlan(db, readPlan(), input, fail);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function updatePlan(
  db: DatabaseSync,
  plan: Omit<Plan, 'treninzi'>,
  input: Record<string, unknown>,
  fail: (status: number, message: string) => never,
) {
  const existingDays: number[] = JSON.parse(plan.dani);
  const {
    odmor,
    datum_trke = plan.datum_trke,
    tempo = plan.tempo,
    dani = existingDays,
  } = input;
  const current = today();
  const race = RACES[plan.distanca];
  const level = Object.keys(LEVELS).indexOf(plan.nivo);
  if (
    !['odmor', 'datum_trke', 'tempo', 'dani'].some((key) => key in input) ||
    (odmor !== undefined && typeof odmor !== 'boolean')
  )
    fail(422, 'Izaberi prilagođavanje plana.');
  if (
    !validDate(datum_trke) ||
    datum_trke <= current ||
    daysBetween(current, datum_trke) > 365
  )
    fail(422, 'Izaberi datum trke u narednih 365 dana.');
  if (
    typeof tempo !== 'number' ||
    !Number.isFinite(tempo) ||
    tempo < 2 ||
    tempo > 30
  )
    fail(422, 'Unesi tempo od 2 do 30 min/km.');
  if (
    !race ||
    level < 0 ||
    !Array.isArray(dani) ||
    dani.length < race.days ||
    dani.length > 5 ||
    new Set(dani).size !== dani.length ||
    dani.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
  )
    fail(422, 'Izaberi važeće dane treninga za distancu plana.');
  const start = plan.pocetak;
  const recreate =
    datum_trke !== plan.datum_trke ||
    (input.dani !== undefined &&
      (dani.length !== existingDays.length ||
        dani.some((day) => !existingDays.includes(day))));
  if (recreate && daysBetween(start, datum_trke) < race.weeks[level] * 7)
    fail(422, 'Novi datum ostavlja premalo vremena za pripremu ove distance.');
  const longDay =
    [plan.dugi_dan, 6, 0].find((day) => dani.includes(day)) ?? dani[0];

  if (tempo !== plan.tempo) {
    const baseline = Math.round((plan.tempo + 1) * 60);
    const offset = Math.round(tempo * 60) - Math.round(plan.tempo * 60);
    db.prepare(
      `UPDATE treninzi SET
      trajanje = ROUND(plan_km * (COALESCE(ciljni_tempo, ?) + ?) / 60),
      ciljni_tempo = COALESCE(ciljni_tempo, ?) + ?
      WHERE plan_id = ? AND datum > ? AND zavrsen = 0 AND plan_km > 0`,
    ).run(baseline, offset, baseline, offset, plan.id, current);
  }
  if (recreate) {
    const stored = db
      .prepare('SELECT * FROM treninzi WHERE plan_id = ? AND datum > ?')
      .all(plan.id, current) as (Training & { rucni_termin: number })[];
    if (
      stored.some(
        (item) =>
          item.rucni_termin && item.zavrsen === 0 && item.datum >= datum_trke,
      )
    )
      fail(
        422,
        'Novi datum trke je pre ručno pomerenog treninga. Prvo pomeri taj trening.',
      );
    const protectedDates = new Set(
      stored
        .filter(
          (item) =>
            item.zavrsen !== 0 || item.plan_km === 0 || item.rucni_termin,
        )
        .map((item) => item.datum),
    );
    const oldVolume = new Map<number, number>();
    for (const item of stored) {
      const remaining = protectedDates.has(item.datum)
        ? 0
        : Math.round(item.plan_km * 10);
      oldVolume.set(
        item.nedelja,
        (oldVolume.get(item.nedelja) ?? 0) + remaining,
      );
    }
    const generated = generatePlan({
      ime: plan.ime,
      datum_trke,
      distanca: plan.distanca,
      nivo: plan.nivo,
      tempo,
      dani,
      dugi_dan: longDay,
      pocetak: start,
      km_odjednom: plan.km_odjednom ?? Math.max(race.base, plan.baza_km),
    }).filter(
      (item) => item.datum > current && !protectedDates.has(item.datum),
    );
    const newVolume = new Map<number, number>();
    for (const item of generated)
      newVolume.set(
        item.nedelja,
        (newVolume.get(item.nedelja) ?? 0) + Math.round(item.plan_km * 10),
      );
    db.prepare(
      'DELETE FROM treninzi WHERE plan_id = ? AND datum > ? AND zavrsen = 0 AND plan_km > 0 AND rucni_termin = 0',
    ).run(plan.id, current);
    const insert =
      db.prepare(`INSERT INTO treninzi (plan_id, datum, nedelja, tip, trajanje, plan_km, ciljni_tempo)
      VALUES (?, ?, ?, ?, ?, ?, ?)`);
    for (const item of generated) {
      const distance = Math.round(item.plan_km * 10);
      const total = newVolume.get(item.nedelja) ?? distance;
      const km =
        Math.floor(
          (distance * Math.min(total, oldVolume.get(item.nedelja) ?? total)) /
            total,
        ) / 10;
      if (!km) continue;
      insert.run(
        plan.id,
        item.datum,
        item.nedelja,
        item.tip,
        Math.round((km * item.ciljni_tempo) / 60),
        km,
        item.ciljni_tempo,
      );
    }
  }
  if (odmor) {
    const removed = db
      .prepare(
        `DELETE FROM treninzi WHERE id = (
      SELECT id FROM treninzi WHERE plan_id = ? AND datum > ? AND zavrsen = 0 AND plan_km > 0 ORDER BY datum LIMIT 1
    )`,
      )
      .run(plan.id, current);
    if (!removed.changes)
      fail(422, 'Nema budućeg treninga koji možeš da zameniš odmorom.');
  }
  db.prepare(
    'UPDATE planovi SET datum_trke = ?, tempo = ?, dani = ?, dana_nedeljno = ?, dugi_dan = ? WHERE id = ?',
  ).run(datum_trke, tempo, JSON.stringify(dani), dani.length, longDay, plan.id);
}
