import { Router, type Request, type RequestHandler } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { Plan, Training } from '../shared/contracts.js';
import {
  daysBetween,
  today,
  validDate,
  validatePlan,
} from '../shared/logic.js';
import { savePlan } from './db.js';
import { prilagodi } from './prilagodi.js';

const decimal = (value: unknown) =>
  typeof value === 'number' || (typeof value === 'string' && value.trim())
    ? Number(value)
    : NaN;
function results(
  input: Record<string, unknown>,
  item: Pick<Training, 'datum'> & Partial<Pick<Training, 'tip' | 'plan_km'>>,
  fail: (status: number, message: string) => never,
) {
  const status = input.zavrsen;
  if (status === 2) {
    if (item.datum > today())
      fail(422, 'Budući trening ne možeš označiti kao propušten.');
    return [2, null, null, 'trcanje', null] as const;
  }
  const option = input.opcija;
  if (option !== 'trcanje' && option !== 'cucnjevi')
    fail(422, 'Izaberi opciju treninga.');
  if (
    option === 'cucnjevi' &&
    (!item.plan_km || item.tip?.startsWith('Dugo') || item.datum > today())
  )
    fail(
      422,
      'Čučnjevi su dostupni samo kao opcija za zakazani lagani trening.',
    );
  if (typeof status !== 'boolean' && status !== 0 && status !== 1)
    fail(422, 'Status treninga mora biti izabran.');
  if (!status) return [0, null, null, option, null] as const;
  if (item.datum > today())
    fail(422, 'Trening možeš evidentirati kad dođe njegov datum.');
  const km = option === 'cucnjevi' ? 0 : decimal(input.stvarno_km);
  const minutes = decimal(input.stvarno_min);
  if (
    !Number.isFinite(km) ||
    km < 0 ||
    km > 150 ||
    (option === 'trcanje' && km === 0) ||
    !Number.isFinite(minutes) ||
    minutes <= 0 ||
    minutes > 1440
  )
    fail(
      422,
      'Unesi kilometražu veću od 0 (do 150 km) i trajanje veće od 0 (do 1440 min). Za čučnjeve unesi samo trajanje.',
    );
  const napor = input.napor ?? null;
  if (
    napor !== null &&
    (typeof napor !== 'number' ||
      !Number.isInteger(napor) ||
      napor < 1 ||
      napor > 10)
  )
    fail(422, 'Oceni napor od 1 do 10.');
  return [1, km, minutes, option, napor] as const;
}

export function makePlanovi(
  db: DatabaseSync,
  fail: (status: number, message: string) => never,
  json: RequestHandler,
  data: (req: Request) => Record<string, unknown>,
) {
  const ruter = Router({ caseSensitive: true, strict: true });
  ruter.get('/planovi', (_req, res) => {
    res.json(
      db
        .prepare(
          'SELECT id, ime, datum_trke, distanca FROM planovi WHERE vlasnik = ? ORDER BY id DESC',
        )
        .all('user:' + res.locals.user.id),
    );
  });
  ruter.post('/planovi', json, (req, res) => {
    const user = res.locals.user;
    const { value, errors } = validatePlan({
      ...data(req),
      ime: user.ime ?? user.korisnicko_ime,
    });
    if (!value) {
      res.status(422).json({ errors });
      return;
    }
    res.status(201).json({ id: savePlan(db, 'user:' + user.id, value) });
  });

  const planPath = /^\/planovi\/(?<id>\d+)$/;
  const workoutList = /^\/planovi\/(?<id>\d+)\/treninzi$/;
  const workoutPath = /^\/planovi\/(?<id>\d+)\/treninzi\/(?<trainingId>\d+)$/;
  const adjustmentPath = /^\/planovi\/(?<id>\d+)\/prilagodi$/;
  const param = (req: Request, naziv: string) => {
    const vrednost = req.params[naziv];
    if (typeof vrednost !== 'string') fail(404, 'Putanja nije pronađena.');
    return vrednost;
  };
  function plan(id: string, userId: number) {
    const row = db
      .prepare('SELECT * FROM planovi WHERE id = ? AND vlasnik = ?')
      .get(id, 'user:' + userId) as
      (Omit<Plan, 'treninzi'> & { vlasnik: string }) | undefined;
    if (!row) fail(404, 'Plan nije pronađen.');
    return row;
  }
  function workout(id: string, trainingId: string, userId: number) {
    plan(id, userId);
    const row = db
      .prepare('SELECT * FROM treninzi WHERE id = ? AND plan_id = ?')
      .get(trainingId, id) as Training | undefined;
    if (!row) fail(404, 'Trening nije pronađen.');
    return row;
  }
  ruter.get(planPath, (req, res) => {
    const id = param(req, 'id');
    const { vlasnik, ...row } = plan(id, res.locals.user.id);
    res.json({
      ...row,
      treninzi: db
        .prepare('SELECT * FROM treninzi WHERE plan_id = ? ORDER BY datum')
        .all(id),
    });
  });
  ruter.patch(planPath, json, (req, res) => {
    const { ime } = data(req);
    const id = param(req, 'id');
    plan(id, res.locals.user.id);
    const name = typeof ime === 'string' ? ime.trim() : '';
    if (!name || name.length > 60) fail(422, 'Unesi ime od 1 do 60 znakova.');
    db.prepare('UPDATE planovi SET ime = ? WHERE id = ?').run(name, id);
    res.json({ ok: true });
  });
  ruter.delete(planPath, (req, res) => {
    const id = param(req, 'id');
    plan(id, res.locals.user.id);
    db.prepare('DELETE FROM planovi WHERE id = ?').run(id);
    res.json({ ok: true });
  });
  ruter.post(adjustmentPath, json, (req, res) => {
    prilagodi(
      db,
      () => plan(param(req, 'id'), res.locals.user.id),
      data(req),
      fail,
    );
    res.json({ ok: true });
  });
  ruter.post(workoutList, json, (req, res) => {
    const input = data(req);
    const id = param(req, 'id');
    const row = plan(id, res.locals.user.id);
    const date = today();
    if (date < row.pocetak || date > row.datum_trke)
      fail(422, 'Današnji datum je van plana.');
    const values = results({ ...input, zavrsen: true }, { datum: date }, fail);
    const result = db
      .prepare(
        `INSERT OR IGNORE INTO treninzi
      (plan_id, datum, nedelja, tip, trajanje, plan_km, zavrsen, stvarno_km, stvarno_min, opcija, napor)
      VALUES (?, ?, ?, 'Dodatna aktivnost', 0, 0, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        date,
        1 + Math.floor(daysBetween(row.pocetak, date) / 7),
        ...values,
      );
    if (!result.changes)
      fail(409, 'Današnji trening već postoji. Uredi ga u rasporedu.');
    res.status(201).json({ ok: true });
  });
  ruter.patch(workoutPath, json, (req, res) => {
    const input = data(req);
    const id = param(req, 'id');
    const trainingId = param(req, 'trainingId');
    const item = workout(id, trainingId, res.locals.user.id);
    if ('datum' in input) {
      const row = plan(id, res.locals.user.id);
      const { datum } = input;
      if (
        Object.keys(input).length !== 1 ||
        !validDate(datum) ||
        datum <= today() ||
        datum < row.pocetak ||
        datum >= row.datum_trke ||
        item.datum <= today() ||
        item.zavrsen !== 0 ||
        item.plan_km <= 0
      )
        fail(
          422,
          'Možeš pomeriti samo budući zakazani trening na drugi budući dan pre trke.',
        );
      const updated = db
        .prepare(
          `UPDATE OR IGNORE treninzi SET datum = ?, nedelja = ?, rucni_termin = 1
        WHERE id = ? AND datum = ? AND zavrsen = 0 AND EXISTS (
          SELECT 1 FROM planovi WHERE id = ? AND vlasnik = ? AND datum_trke > ?
        )`,
        )
        .run(
          datum,
          1 + Math.floor(daysBetween(row.pocetak, datum) / 7),
          trainingId,
          item.datum,
          id,
          'user:' + res.locals.user.id,
          datum,
        );
      if (!updated.changes)
        fail(
          409,
          'Trening je izmenjen ili izabrani datum više nije dostupan. Osveži raspored.',
        );
    } else {
      const values = results(input, item, fail);
      db.prepare(
        'UPDATE treninzi SET zavrsen = ?, stvarno_km = ?, stvarno_min = ?, opcija = ?, napor = ? WHERE id = ?',
      ).run(...values, trainingId);
    }
    res.json({ ok: true });
  });
  ruter.delete(workoutPath, (req, res) => {
    const id = param(req, 'id');
    const trainingId = param(req, 'trainingId');
    const item = workout(id, trainingId, res.locals.user.id);
    if (item.plan_km && req.query.zapis === '1') {
      db.prepare(
        "UPDATE treninzi SET zavrsen = 0, stvarno_km = NULL, stvarno_min = NULL, opcija = 'trcanje', napor = NULL WHERE id = ?",
      ).run(trainingId);
    } else {
      db.prepare('DELETE FROM treninzi WHERE id = ?').run(trainingId);
    }
    res.json({ ok: true });
  });
  ruter.all([planPath, workoutList, workoutPath, adjustmentPath], () =>
    fail(405, 'Metoda zahteva nije podržana.'),
  );
  return ruter;
}
