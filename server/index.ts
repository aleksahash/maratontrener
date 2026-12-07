import express from 'express';
import { existsSync } from 'node:fs';
import type { ErrorRequestHandler, Request } from 'express';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { DatabaseSync } from 'node:sqlite';
import { createAuth, profile } from './auth.js';
import { postgres, sqlite, type Baza } from './veza.js';
import { openDatabase } from './db.js';
import { makeDnevnik } from './dnevnik.js';
import { makePlanovi } from './planovi.js';
import { podesavanja } from './pokretanje.js';
import { SVE_PUTANJE } from '../shared/putanje.js';

function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status });
}

const json = express.json({ limit: 16_384, inflate: false });
function data(req: Request): Record<string, unknown> {
  if (!req.is('application/json')) fail(415, 'Očekivan je JSON.');
  const body: unknown = req.body;
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    req.get('content-length') === '0'
  )
    fail(400, 'Zahtev nije ispravan.');
  return body as Record<string, unknown>;
}

export function makeServer(
  db: DatabaseSync | Baza,
  clientPath = fileURLToPath(new URL('../client', import.meta.url)),
  postavke = podesavanja(),
) {
  const app = express();
  const api = express.Router({ caseSensitive: true, strict: true });
  const veza = 'transakcija' in db ? db : sqlite(db);
  const auth = createAuth(veza, fail, postavke.bezbedanKolacic);
  const dnevnik = makeDnevnik(veza, fail);
  app.disable('x-powered-by');
  app.set('trust proxy', postavke.posrednik ?? false);
  app.set('case sensitive routing', true);
  app.set('strict routing', true);
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy':
        "default-src 'self'; connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com; img-src 'self' data:; worker-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    });
    next();
  });
  app.use((req, _res, next) => {
    if (postavke.produkcija && !req.secure)
      fail(400, 'Produkcija zahteva HTTPS vezu.');
    next();
  });
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.get('sec-fetch-site') === 'cross-site')
      fail(403, 'Zahtev sa drugog sajta nije dozvoljen.');
    const poreklo = req.get('origin');
    if (
      postavke.produkcija &&
      poreklo &&
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      poreklo !== `${req.protocol}://${req.get('host')}`
    )
      fail(403, 'Zahtev sa drugog sajta nije dozvoljen.');
    next();
  });
  app.get('/nalog', (_req, res) => {
    res.redirect('/prijava');
  });
  app.get('/registracija', (_req, res) => {
    res.redirect('/prijava?mode=registracija');
  });
  api.get(['/nalog', '/profil'], async (req, res) => {
    res.json(profile(await auth.current(req)));
  });
  api.post('/profil', json, async (req, res) => {
    const { radnja, ...credentials } = data(req);
    if (radnja === 'odjava') {
      await auth.logout(req, res);
      res.json({ ok: true });
    } else if (radnja === 'prijava' || radnja === 'registracija') {
      res.json(
        await auth.authenticate(
          req,
          res,
          credentials,
          radnja === 'registracija',
        ),
      );
    } else {
      fail(422, 'Izaberi radnju za nalog.');
    }
  });
  api.post('/odjava', json, async (req, res) => {
    data(req);
    await auth.logout(req, res);
    res.json({ ok: true });
  });
  api.post(['/prijava', '/registracija'], json, async (req, res) => {
    res.json(
      await auth.authenticate(
        req,
        res,
        data(req),
        req.path === '/registracija',
      ),
    );
  });
  api.use(async (req, res, next) => {
    const user = await auth.current(req);
    if (!user) fail(401, 'Prijavi se da bi sačuvao i pregledao svoje planove.');
    res.locals.user = user;
    next();
  });
  api.get('/dnevnik', async (_req, res) => {
    res.json(await dnevnik.read(res.locals.user.id));
  });
  api.put('/dnevnik', json, async (req, res) => {
    res.json(await dnevnik.write(res.locals.user.id, data(req)));
  });
  api.put('/dnevnik/oporavak', json, async (req, res) => {
    res.json(
      await dnevnik.write(res.locals.user.id, { oporavak: [data(req)] }),
    );
  });
  api.put('/dnevnik/okrepa', json, async (req, res) => {
    res.json(await dnevnik.write(res.locals.user.id, { okrepa: data(req) }));
  });
  api.put('/dnevnik/lista-trke', json, async (req, res) => {
    res.json(
      await dnevnik.write(res.locals.user.id, {
        listaTrke: data(req).listaTrke,
      }),
    );
  });
  api.use(makePlanovi(veza, fail, json, data));
  api.use(() => fail(404, 'Putanja nije pronađena.'));
  app.use('/api', api);
  app.use(express.static(clientPath, { index: false, redirect: false }));
  app.get(SVE_PUTANJE, (_req, res) => {
    res.sendFile('index.html', { root: clientPath });
  });
  app.use((req, res) => {
    res.vary('Accept');
    if (
      (req.method === 'GET' || req.method === 'HEAD') &&
      req.accepts(['json', 'html']) === 'html'
    ) {
      res.status(404).sendFile('index.html', { root: clientPath });
      return;
    }
    fail(404, 'Stranica nije pronađena.');
  });
  const errorHandler: ErrorRequestHandler = (
    error: unknown,
    _req,
    res,
    next,
  ) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    const status =
      error instanceof Error &&
      'status' in error &&
      typeof error.status === 'number'
        ? error.status
        : 500;
    const parserError = error instanceof Error && 'type' in error;
    const message =
      status >= 500
        ? 'Greška na serveru. Pokušaj ponovo.'
        : status === 413
          ? 'Zahtev je prevelik.'
          : status === 415
            ? 'Očekivan je JSON.'
            : status === 404 && !res.get('Cache-Control')
              ? 'Stranica nije pronađena.'
              : parserError || status === 400
                ? 'Zahtev nije ispravan.'
                : (error as Error).message;
    if (status >= 500) console.error(error);
    res.status(status).json({ message });
  };
  app.use(errorHandler);
  return app;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (
    !process.env.DATABASE_URL &&
    !process.env.DB_PATH &&
    existsSync('.env.local')
  )
    process.loadEnvFile('.env.local');
  if (process.env.MARATON_ENV_FILE)
    process.loadEnvFile(process.env.MARATON_ENV_FILE);
  const postavke = podesavanja();
  const host = process.env.HOST ?? '127.0.0.1';
  const port = Number(process.env.PORT ?? 3000);
  const db = postavke.adresaBaze
    ? await postgres(postavke.adresaBaze, process.env.SUPABASE_CA_FILE)
    : sqlite(openDatabase(postavke.baza));
  const server = makeServer(db, undefined, postavke).listen(port, host, () =>
    console.log(`Maratontrener · http://${host}:${port}`),
  );
  const stop = () =>
    server.close(() => {
      void Promise.resolve(db.close()).catch(console.error);
    });
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
