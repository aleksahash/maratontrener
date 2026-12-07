import express from 'express';
import type { ErrorRequestHandler, Request } from 'express';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { DatabaseSync } from 'node:sqlite';
import { createAuth, profile } from './auth.js';
import { openDatabase, savePlan } from './db.js';
import { makeDnevnik } from './dnevnik.js';
import { prilagodi } from './prilagodi.js';
import { podesavanja } from './pokretanje.js';
import type { Plan, Training } from '../shared/contracts.js';
import { daysBetween, today, validDate, validatePlan } from '../shared/logic.js';

function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status });
}

const json = express.json({ limit: 16_384, inflate: false });
const decimal = (value: unknown) => typeof value === 'number' || (typeof value === 'string' && value.trim())
  ? Number(value) : NaN;
function data(req: Request): Record<string, unknown> {
  if (!req.is('application/json')) fail(415, 'Očekivan je JSON.');
  const body: unknown = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || req.get('content-length') === '0')
    fail(400, 'Zahtev nije ispravan.');
  return body as Record<string, unknown>;
}

function results(input: Record<string, unknown>, item: Pick<Training, 'datum'> & Partial<Pick<Training, 'tip' | 'plan_km'>>) {
  const status = input.zavrsen;
  if (status === 2) {
    if (item.datum > today()) fail(422, 'Budući trening ne možeš označiti kao propušten.');
    return [2, null, null, 'trcanje', null] as const;
  }
  const option = input.opcija;
  if (option !== 'trcanje' && option !== 'cucnjevi') fail(422, 'Izaberi opciju treninga.');
  if (option === 'cucnjevi' && (!item.plan_km || item.tip?.startsWith('Dugo') || item.datum > today()))
    fail(422, 'Čučnjevi su dostupni samo kao opcija za zakazani lagani trening.');
  if (typeof status !== 'boolean' && status !== 0 && status !== 1) fail(422, 'Status treninga mora biti izabran.');
  if (!status) return [0, null, null, option, null] as const;
  if (item.datum > today()) fail(422, 'Trening možeš evidentirati kad dođe njegov datum.');
  const km = option === 'cucnjevi' ? 0 : decimal(input.stvarno_km);
  const minutes = decimal(input.stvarno_min);
  if (!Number.isFinite(km) || km < 0 || km > 150 || (option === 'trcanje' && km === 0)
    || !Number.isFinite(minutes) || minutes <= 0 || minutes > 1440)
    fail(422, 'Unesi kilometražu veću od 0 (do 150 km) i trajanje veće od 0 (do 1440 min). Za čučnjeve unesi samo trajanje.');
  const napor = input.napor ?? null;
  if (napor !== null && (typeof napor !== 'number' || !Number.isInteger(napor) || napor < 1 || napor > 10))
    fail(422, 'Oceni napor od 1 do 10.');
  return [1, km, minutes, option, napor] as const;
}

export function makeServer(db: DatabaseSync, clientPath = fileURLToPath(new URL('../client', import.meta.url)), postavke = podesavanja()) {
  const app = express();
  const api = express.Router({ caseSensitive: true, strict: true });
  const auth = createAuth(db, fail, postavke.bezbedanKolacic);
  const dnevnik = makeDnevnik(db, fail);
  app.disable('x-powered-by');
  app.set('trust proxy', postavke.posrednik ?? false);
  app.set('case sensitive routing', true);
  app.set('strict routing', true);
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; connect-src 'self' https://api.open-meteo.com; img-src 'self' data:; worker-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    });
    next();
  });
  app.use((req, _res, next) => {
    if (postavke.produkcija && !req.secure) fail(400, 'Produkcija zahteva HTTPS vezu.');
    next();
  });
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.get('sec-fetch-site') === 'cross-site') fail(403, 'Zahtev sa drugog sajta nije dozvoljen.');
    const poreklo = req.get('origin');
    if (postavke.produkcija && poreklo && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)
      && poreklo !== `${req.protocol}://${req.get('host')}`) fail(403, 'Zahtev sa drugog sajta nije dozvoljen.');
    next();
  });
  app.get('/nalog', (_req, res) => { res.redirect('/prijava'); });
  app.get('/registracija', (_req, res) => { res.redirect('/prijava?mode=registracija'); });
  api.get(['/nalog', '/profil'], (req, res) => {
    res.json(profile(auth.current(req)));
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
  api.get('/dnevnik', (_req, res) => {
    res.json(dnevnik.read(res.locals.user.id));
  });
  api.put('/dnevnik', json, (req, res) => {
    res.json(dnevnik.write(res.locals.user.id, data(req)));
  });
  api.put('/dnevnik/oporavak', json, (req, res) => {
    res.json(dnevnik.write(res.locals.user.id, { oporavak: [data(req)] }));
  });
  api.put('/dnevnik/okrepa', json, (req, res) => {
    res.json(dnevnik.write(res.locals.user.id, { okrepa: data(req) }));
  });
  api.put('/dnevnik/lista-trke', json, (req, res) => {
    res.json(dnevnik.write(res.locals.user.id, { listaTrke: data(req).listaTrke }));
  });
  api.get('/planovi', (_req, res) => {
    res.json(db.prepare('SELECT id, ime, datum_trke, distanca FROM planovi WHERE vlasnik = ? ORDER BY id DESC').all('user:' + res.locals.user.id));
  });
  api.post('/planovi', json, (req, res) => {
    const user = res.locals.user;
    const { value, errors } = validatePlan({ ...data(req), ime: user.ime ?? user.korisnicko_ime });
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
  api.post(adjustmentPath, json, (req, res) => {
    prilagodi(db, () => plan(req.params.id, res.locals.user.id), data(req), fail);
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
      (plan_id, datum, nedelja, tip, trajanje, plan_km, zavrsen, stvarno_km, stvarno_min, opcija, napor)
      VALUES (?, ?, ?, 'Dodatna aktivnost', 0, 0, ?, ?, ?, ?, ?)`).run(id, date,
      1 + Math.floor(daysBetween(row.pocetak, date) / 7), ...values);
    if (!result.changes) fail(409, 'Današnji trening već postoji. Uredi ga u rasporedu.');
    res.status(201).json({ ok: true });
  });
  api.patch(workoutPath, json, (req, res) => {
    const input = data(req);
    const { id, trainingId } = req.params;
    const item = workout(id, trainingId, res.locals.user.id);
    if ('datum' in input) {
      const row = plan(id, res.locals.user.id);
      const { datum } = input;
      if (Object.keys(input).length !== 1 || !validDate(datum) || datum <= today() || datum < row.pocetak || datum >= row.datum_trke
        || item.datum <= today() || item.zavrsen !== 0 || item.plan_km <= 0)
        fail(422, 'Možeš pomeriti samo budući zakazani trening na drugi budući dan pre trke.');
      const updated = db.prepare(`UPDATE OR IGNORE treninzi SET datum = ?, nedelja = ?, rucni_termin = 1
        WHERE id = ? AND datum = ? AND zavrsen = 0 AND EXISTS (
          SELECT 1 FROM planovi WHERE id = ? AND vlasnik = ? AND datum_trke > ?
        )`).run(datum, 1 + Math.floor(daysBetween(row.pocetak, datum) / 7), trainingId, item.datum,
        id, 'user:' + res.locals.user.id, datum);
      if (!updated.changes) fail(409, 'Trening je izmenjen ili izabrani datum više nije dostupan. Osveži raspored.');
    } else {
      const values = results(input, item);
      db.prepare('UPDATE treninzi SET zavrsen = ?, stvarno_km = ?, stvarno_min = ?, opcija = ?, napor = ? WHERE id = ?').run(...values, trainingId);
    }
    res.json({ ok: true });
  });
  api.delete(workoutPath, (req, res) => {
    const { id, trainingId } = req.params;
    const item = workout(id, trainingId, res.locals.user.id);
    if (item.plan_km && req.query.zapis === '1') {
      db.prepare("UPDATE treninzi SET zavrsen = 0, stvarno_km = NULL, stvarno_min = NULL, opcija = 'trcanje', napor = NULL WHERE id = ?").run(trainingId);
    } else {
      db.prepare('DELETE FROM treninzi WHERE id = ?').run(trainingId);
    }
    res.json({ ok: true });
  });
  api.all([planPath, workoutList, workoutPath, adjustmentPath], () => fail(405, 'Metoda zahteva nije podržana.'));
  api.use(() => fail(404, 'Putanja nije pronađena.'));
  app.use('/api', api);
  app.use(express.static(clientPath, { index: false, redirect: false }));
  app.get(['/', '/dashboard', '/pregled', '/tempo', '/novi-plan', '/moj-plan', '/dnevnik', '/vreme', '/dokumenti', '/prijava'], (_req, res) => {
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
  const postavke = podesavanja();
  const host = process.env.HOST ?? '127.0.0.1';
  const port = Number(process.env.PORT ?? 3000);
  const db = openDatabase(postavke.baza);
  const server = makeServer(db, undefined, postavke).listen(port, host, () => console.log(`Maratontrener · http://${host}:${port}`));
  const stop = () => server.close(() => db.close());
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
