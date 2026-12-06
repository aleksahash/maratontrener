import express from 'express';
import type { ErrorRequestHandler, Request } from 'express';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { DatabaseSync } from 'node:sqlite';
import { createAuth } from './auth.js';
import { openDatabase, savePlan } from './db.js';
import type { Plan, Training } from '../shared/contracts.js';
import { daysBetween, today, validatePlan } from '../shared/logic.js';

function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status });
}

const json = express.json({ limit: 16_384, inflate: false });
function data(req: Request): Record<string, unknown> {
  if (!req.is('application/json')) fail(415, 'Očekivan je JSON.');
  const body: unknown = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || req.get('content-length') === '0')
    fail(400, 'Zahtev nije ispravan.');
  return body as Record<string, unknown>;
}

function results(input: Record<string, unknown>, item: Pick<Training, 'datum'> & Partial<Pick<Training, 'tip' | 'plan_km'>>) {
  const option = input.opcija;
  if (option !== 'trcanje' && option !== 'cucnjevi') fail(422, 'Izaberi opciju treninga.');
  if (option === 'cucnjevi' && (!item.plan_km || item.tip?.startsWith('Dugo') || item.datum > today()))
    fail(422, 'Čučnjevi su dostupni samo kao opcija za zakazani lagani trening.');
  if (typeof input.zavrsen !== 'boolean') fail(422, 'Status treninga mora biti izabran.');
  if (!input.zavrsen) return [0, null, null, option] as const;
  if (item.datum > today()) fail(422, 'Trening možeš evidentirati kad dođe njegov datum.');
  const km = option === 'cucnjevi' ? 0 : Number(input.stvarno_km);
  const minutes = Number(input.stvarno_min);
  if (!Number.isFinite(km) || km < 0 || km > 150 || (option === 'trcanje' && km === 0)
    || !Number.isFinite(minutes) || minutes <= 0 || minutes > 1440)
    fail(422, 'Unesi kilometražu veću od 0 (do 150 km) i trajanje veće od 0 (do 1440 min). Za čučnjeve unesi samo trajanje.');
  return [1, km, minutes, option] as const;
}

export function makeServer(db: DatabaseSync, clientPath = resolve('dist/client')) {
  const app = express();
  const api = express.Router({ caseSensitive: true, strict: true });
  const auth = createAuth(db, fail);
  app.disable('x-powered-by');
  app.set('case sensitive routing', true);
  app.set('strict routing', true);
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; connect-src 'self' https://api.open-meteo.com; img-src 'self' data:; worker-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    });
    next();
  });
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.get('sec-fetch-site') === 'cross-site') fail(403, 'Zahtev sa drugog sajta nije dozvoljen.');
    next();
  });
  app.get('/nalog', (_req, res) => { res.redirect('/prijava'); });
  app.get('/registracija', (_req, res) => { res.redirect('/prijava?mode=registracija'); });
  api.get(['/nalog', '/profil'], (req, res) => {
    res.json({ korisnicko_ime: auth.current(req)?.korisnicko_ime ?? null });
  });
  api.post('/profil', json, async (req, res) => {
    const { radnja, ...credentials } = data(req);
    if (radnja === 'odjava') {
      auth.logout(req, res);
      res.json({ ok: true });
    } else if (radnja === 'prijava' || radnja === 'registracija') {
      res.json(await auth.authenticate(req, res, credentials, radnja === 'registracija'));
    } else {
      fail(422, 'Izaberi radnju za nalog.');
    }
  });
  api.post('/odjava', json, (req, res) => {
    data(req);
    auth.logout(req, res);
    res.json({ ok: true });
  });
  api.post(['/prijava', '/registracija'], json, async (req, res) => {
    res.json(await auth.authenticate(req, res, data(req), req.path === '/registracija'));
  });
  api.use((req, res, next) => {
    const user = auth.current(req);
    if (!user) fail(401, 'Prijavi se da bi sačuvao i pregledao svoje planove.');
    res.locals.user = user;
    next();
  });
  api.get('/planovi', (_req, res) => {
    res.json(db.prepare('SELECT id, ime, datum_trke, distanca FROM planovi WHERE vlasnik = ? ORDER BY id DESC').all('user:' + res.locals.user.id));
  });
  api.post('/planovi', json, (req, res) => {
    const user = res.locals.user;
    const { value, errors } = validatePlan({ ...data(req), ime: user.korisnicko_ime });
    if (!value) {
      res.status(422).json({ errors });
      return;
    }
    res.status(201).json({ id: savePlan(db, 'user:' + user.id, value) });
  });

  const planPath = /^\/planovi\/(?<id>\d+)$/;
  const workoutList = /^\/planovi\/(?<id>\d+)\/treninzi$/;
  const workoutPath = /^\/planovi\/(?<id>\d+)\/treninzi\/(?<trainingId>\d+)$/;
  function plan(id: string, userId: number) {
    const row = db.prepare('SELECT * FROM planovi WHERE id = ? AND vlasnik = ?')
      .get(id, 'user:' + userId) as (Omit<Plan, 'treninzi'> & { vlasnik: string }) | undefined;
    if (!row) fail(404, 'Plan nije pronađen.');
    return row;
  }
  function workout(id: string, trainingId: string, userId: number) {
    plan(id, userId);
    const row = db.prepare('SELECT * FROM treninzi WHERE id = ? AND plan_id = ?')
      .get(trainingId, id) as Training | undefined;
    if (!row) fail(404, 'Trening nije pronađen.');
    return row;
  }
  api.get(planPath, (req, res) => {
    const { id } = req.params;
    const { vlasnik, ...row } = plan(id, res.locals.user.id);
    res.json({ ...row, treninzi: db.prepare('SELECT * FROM treninzi WHERE plan_id = ? ORDER BY datum').all(id) });
  });
  api.patch(planPath, json, (req, res) => {
    const { ime } = data(req);
    const { id } = req.params;
    plan(id, res.locals.user.id);
    const name = typeof ime === 'string' ? ime.trim() : '';
    if (!name || name.length > 60) fail(422, 'Unesi ime od 1 do 60 znakova.');
    db.prepare('UPDATE planovi SET ime = ? WHERE id = ?').run(name, id);
    res.json({ ok: true });
  });
  api.delete(planPath, (req, res) => {
    const { id } = req.params;
    plan(id, res.locals.user.id);
    db.prepare('DELETE FROM planovi WHERE id = ?').run(id);
    res.json({ ok: true });
  });
  api.post(workoutList, json, (req, res) => {
    const input = data(req);
    const { id } = req.params;
    const row = plan(id, res.locals.user.id);
    const date = today();
    if (date < row.pocetak || date > row.datum_trke) fail(422, 'Današnji datum je van plana.');
    const values = results({ ...input, zavrsen: true }, { datum: date });
    const result = db.prepare(`INSERT OR IGNORE INTO treninzi
      (plan_id, datum, nedelja, tip, trajanje, plan_km, zavrsen, stvarno_km, stvarno_min, opcija)
      VALUES (?, ?, ?, 'Dodatna aktivnost', 0, 0, ?, ?, ?, ?)`).run(id, date,
      1 + Math.floor(daysBetween(row.pocetak, date) / 7), ...values);
    if (!result.changes) fail(409, 'Današnji trening već postoji. Uredi ga u rasporedu.');
    res.status(201).json({ ok: true });
  });
  api.patch(workoutPath, json, (req, res) => {
    const input = data(req);
    const { id, trainingId } = req.params;
    const values = results(input, workout(id, trainingId, res.locals.user.id));
    db.prepare('UPDATE treninzi SET zavrsen = ?, stvarno_km = ?, stvarno_min = ?, opcija = ? WHERE id = ?').run(...values, trainingId);
    res.json({ ok: true });
  });
  api.delete(workoutPath, (req, res) => {
    const { id, trainingId } = req.params;
    const item = workout(id, trainingId, res.locals.user.id);
    if (item.plan_km && req.query.zapis === '1') {
      db.prepare("UPDATE treninzi SET zavrsen = 0, stvarno_km = NULL, stvarno_min = NULL, opcija = 'trcanje' WHERE id = ?").run(trainingId);
    } else {
      db.prepare('DELETE FROM treninzi WHERE id = ?').run(trainingId);
    }
    res.json({ ok: true });
  });
  api.all([planPath, workoutList, workoutPath], () => fail(405, 'Metoda zahteva nije podržana.'));
  api.use(() => fail(404, 'Putanja nije pronađena.'));
  app.use('/api', api);
  app.use(express.static(clientPath, { index: false, redirect: false }));
  app.get(['/', '/dashboard', '/pregled', '/tempo', '/novi-plan', '/moj-plan', '/dokumenti', '/prijava'], (_req, res) => {
    res.sendFile(resolve(clientPath, 'index.html'));
  });
  app.use(() => fail(404, 'Stranica nije pronađena.'));
  const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    const status = error instanceof Error && 'status' in error && typeof error.status === 'number' ? error.status : 500;
    const parserError = error instanceof Error && 'type' in error;
    const message = status >= 500 ? 'Greška na serveru. Pokušaj ponovo.'
      : status === 413 ? 'Zahtev je prevelik.'
      : status === 415 ? 'Očekivan je JSON.'
      : status === 404 && !res.get('Cache-Control') ? 'Stranica nije pronađena.'
      : parserError || status === 400 ? 'Zahtev nije ispravan.'
      : (error as Error).message;
    if (status >= 500) console.error(error);
    res.status(status).json({ message });
  };
  app.use(errorHandler);
  return app;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = process.env.HOST ?? '127.0.0.1';
  const port = Number(process.env.PORT ?? 3000);
  const db = openDatabase(process.env.DB_PATH ?? 'data/maraton.sqlite');
  const server = makeServer(db).listen(port, host, () => console.log(`Maraton trener · http://${host}:${port}`));
  const stop = () => server.close(() => db.close());
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
