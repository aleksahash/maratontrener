import { Router, type Request, type RequestHandler } from 'express';
import type { Baza, Upiti } from './veza.js';
import type { Plan, Training } from '../shared/contracts.js';
import {
  daysBetween,
  today,
  validDate,
  validatePlan,
} from '../shared/logic.js';
import { savePlan } from './upis-plana.js';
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
  db: Baza,
  fail: (status: number, message: string) => never,
  json: RequestHandler,
  data: (req: Request) => Record<string, unknown>,
) {
  const ruter = Router({ caseSensitive: true, strict: true });
  ruter.get('/planovi', async (_req, res) => {
    res.json(
      await db
        .prepare(
          'SELECT id, ime, datum_trke, distanca FROM planovi WHERE vlasnik = ? ORDER BY id DESC',
        )
        .all('user:' + res.locals.user.id),
    );
  });
  ruter.post('/planovi', json, async (req, res) => {
    const user = res.locals.user;
    const { value, errors } = validatePlan({
      ...data(req),
      ime: user.ime ?? user.korisnicko_ime,
    });
    if (!value) {
      res.status(422).json({ errors });
      return;
    }
    res.status(201).json({ id: await savePlan(db, 'user:' + user.id, value) });
  });

  const planPath = /^\/planovi\/(?<id>\d+)$/;
  const workoutList = /^\/planovi\/(?<id>\d+)\/treninzi$/;
  const workoutPath = /^\/planovi\/(?<id>\d+)\/treninzi\/(?<trainingId>\d+)$/;
  const adjustmentPath = /^\/planovi\/(?<id>\d+)\/prilagodi$/;
  const param = (req: Request, naziv: string) => {
    const vrednost = Number(req.params[naziv]);
    if (!Number.isInteger(vrednost) || vrednost <= 0 || vrednost > 2147483647)
      fail(404, 'Putanja nije pronađena.');
    return vrednost;
  };
  async function plan(
    upiti: Upiti,
    id: number,
    userId: number,
    zakljucaj = false,
  ) {
    const row = await upiti
      .prepare(
        'SELECT * FROM planovi WHERE id = ? AND vlasnik = ?' +
          (zakljucaj ? upiti.zakljucajRed : ''),
      )
      .get<Omit<Plan, 'treninzi'> & { vlasnik: string }>(id, 'user:' + userId);
    if (!row) fail(404, 'Plan nije pronađen.');
    return row;
  }
  async function workout(upiti: Upiti, id: number, trainingId: number) {
    const row = await upiti
      .prepare('SELECT * FROM treninzi WHERE id = ? AND plan_id = ?')
      .get<Training>(trainingId, id);
    if (!row) fail(404, 'Trening nije pronađen.');
    return row;
  }
  ruter.get(planPath, async (req, res) => {
    const id = param(req, 'id');
    const { vlasnik, ...row } = await plan(db, id, res.locals.user.id);
    res.json({
      ...row,
      treninzi: await db
        .prepare('SELECT * FROM treninzi WHERE plan_id = ? ORDER BY datum')
        .all(id),
    });
  });
  ruter.patch(planPath, json, async (req, res) => {
    const { ime } = data(req);
    const id = param(req, 'id');
    const name = typeof ime === 'string' ? ime.trim() : '';
    if (!name || name.length > 60) fail(422, 'Unesi ime od 1 do 60 znakova.');
    const result = await db
      .prepare('UPDATE planovi SET ime = ? WHERE id = ? AND vlasnik = ?')
      .run(name, id, 'user:' + res.locals.user.id);
    if (!result.changes) fail(404, 'Plan nije pronađen.');
    res.json({ ok: true });
  });
  ruter.delete(planPath, async (req, res) => {
    const result = await db
      .prepare('DELETE FROM planovi WHERE id = ? AND vlasnik = ?')
      .run(param(req, 'id'), 'user:' + res.locals.user.id);
    if (!result.changes) fail(404, 'Plan nije pronađen.');
    res.json({ ok: true });
  });
  ruter.post(adjustmentPath, json, async (req, res) => {
    const input = data(req);
    await db.transakcija(async (tx) => {
      const row = await plan(tx, param(req, 'id'), res.locals.user.id, true);
      await prilagodi(tx, row, input, fail);
    });
    res.json({ ok: true });
  });
  ruter.post(workoutList, json, async (req, res) => {
    const input = data(req);
    const id = param(req, 'id');
    await db.transakcija(async (tx) => {
      const row = await plan(tx, id, res.locals.user.id, true);
      const date = today();
      if (date < row.pocetak || date > row.datum_trke)
        fail(422, 'Današnji datum je van plana.');
      const values = results(
        { ...input, zavrsen: true },
        { datum: date },
        fail,
      );
      const result = await tx
        .prepare(
          `INSERT INTO treninzi
        (plan_id, datum, nedelja, tip, trajanje, plan_km, zavrsen, stvarno_km, stvarno_min, opcija, napor)
        VALUES (?, ?, ?, 'Dodatna aktivnost', 0, 0, ?, ?, ?, ?, ?)
        ON CONFLICT (plan_id, datum) DO NOTHING`,
        )
        .run(
          id,
          date,
          1 + Math.floor(daysBetween(row.pocetak, date) / 7),
          ...values,
        );
      if (!result.changes)
        fail(409, 'Današnji trening već postoji. Uredi ga u rasporedu.');
    });
    res.status(201).json({ ok: true });
  });
  ruter.patch(workoutPath, json, async (req, res) => {
    const input = data(req);
    const id = param(req, 'id');
    const trainingId = param(req, 'trainingId');
    await db.transakcija(async (tx) => {
      const row = await plan(tx, id, res.locals.user.id, true);
      const item = await workout(tx, id, trainingId);
      if ('datum' in input) {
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
        const updated = await tx
          .prepare(
            `UPDATE treninzi SET datum = ?, nedelja = ?, rucni_termin = 1
          WHERE id = ? AND NOT EXISTS (
            SELECT 1 FROM treninzi WHERE plan_id = ? AND datum = ? AND id <> ?
          )`,
          )
          .run(
            datum,
            1 + Math.floor(daysBetween(row.pocetak, datum) / 7),
            trainingId,
            id,
            datum,
            trainingId,
          );
        if (!updated.changes)
          fail(
            409,
            'Trening je izmenjen ili izabrani datum više nije dostupan. Osveži raspored.',
          );
      } else {
        const values = results(input, item, fail);
        await tx
          .prepare(
            'UPDATE treninzi SET zavrsen = ?, stvarno_km = ?, stvarno_min = ?, opcija = ?, napor = ? WHERE id = ?',
          )
          .run(...values, trainingId);
      }
    });
    res.json({ ok: true });
  });
  ruter.delete(workoutPath, async (req, res) => {
    const id = param(req, 'id');
    const trainingId = param(req, 'trainingId');
    await db.transakcija(async (tx) => {
      await plan(tx, id, res.locals.user.id, true);
      const item = await workout(tx, id, trainingId);
      if (item.plan_km && req.query.zapis === '1') {
        await tx
          .prepare(
            "UPDATE treninzi SET zavrsen = 0, stvarno_km = NULL, stvarno_min = NULL, opcija = 'trcanje', napor = NULL WHERE id = ?",
          )
          .run(trainingId);
      } else {
        await tx.prepare('DELETE FROM treninzi WHERE id = ?').run(trainingId);
      }
    });
    res.json({ ok: true });
  });
  ruter.all([planPath, workoutList, workoutPath, adjustmentPath], () =>
    fail(405, 'Metoda zahteva nije podržana.'),
  );
  return ruter;
}
