import { createServer } from 'node:http';
import { createAuth } from './auth.js';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { openDatabase, savePlan } from './db.js';
import { today, daysBetween, validatePlan } from './public/logic.js';

const files = new Map([
  ['/', ['index.html', 'text/html']], ['/novi-plan', ['novi-plan.html', 'text/html']],
  ['/moj-plan', ['moj-plan.html', 'text/html']], ['/style.css', ['style.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']], ['/logic.js', ['logic.js', 'text/javascript']],
  ['/weather.js', ['weather.js', 'text/javascript']], ['/runner.webp', ['runner.webp', 'image/webp']]
]);

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function body(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) fail(415, 'Očekivan je JSON.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16_384) fail(413, 'Zahtev je prevelik.');
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString());
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    fail(400, 'Zahtev nije ispravan.');
  }
}

function logValues(data, item) {
  const option = data.opcija;
  if (!['trcanje', 'cucnjevi'].includes(option)) fail(422, 'Izaberi opciju treninga.');
  if (option === 'cucnjevi' && (!item.plan_km || item.tip.startsWith('Dugo') || item.datum > today()))
    fail(422, 'Čučnjevi su dostupni samo kao opcija za zakazani lagani trening.');
  if (typeof data.zavrsen !== 'boolean') fail(422, 'Status treninga mora biti izabran.');
  if (!data.zavrsen) return [0, null, null, option];
  if (item.datum > today()) fail(422, 'Trening možeš evidentirati kad dođe njegov datum.');
  const km = option === 'cucnjevi' ? 0 : Number(data.stvarno_km);
  const minutes = Number(data.stvarno_min);
  if (!Number.isFinite(km) || km < 0 || km > 150 || (option === 'trcanje' && km === 0)
    || !Number.isFinite(minutes) || minutes <= 0 || minutes > 1440) {
    fail(422, 'Unesi kilometražu veću od 0 (do 150 km) i trajanje veće od 0 (do 1440 min). Za čučnjeve unesi samo trajanje.');
  }
  return [1, km, minutes, option];
}

export function makeServer(db) {
  const auth = createAuth(db, fail);
  return createServer(async (req, res) => {
    const method = req.method;
    const url = new URL(req.url, 'http://localhost');
    const path = url.pathname;
    const json = (data, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    try {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'self' https://api.open-meteo.com; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
      if (method === 'GET' && path === '/nalog') {
        res.writeHead(302, { Location: '/?panel=profil' });
        return res.end();
      }
      const asset = files.get(path);
      if (method === 'GET' && asset) {
        let content = await readFile(new URL(`./public/${asset[0]}`, import.meta.url));
        if (asset[1] === 'text/html') {
          const dialog = await readFile(new URL('./public/account-dialog.html', import.meta.url), 'utf8');
          content = content.toString('utf8').replace('<!-- account-dialog -->', dialog);
        }
        res.writeHead(200, { 'Content-Type': asset[1].startsWith('text/') ? asset[1] + '; charset=utf-8' : asset[1] });
        return res.end(content);
      }
      if (!path.startsWith('/api/')) fail(404, 'Stranica nije pronađena.');
      if (req.headers['sec-fetch-site'] === 'cross-site') fail(403, 'Zahtev sa drugog sajta nije dozvoljen.');
      if (['/api/nalog', '/api/profil'].includes(path) && method === 'GET') {
        const user = auth.current(req);
        return json({ korisnicko_ime: user?.korisnicko_ime ?? null });
      }
      if (path === '/api/profil' && method === 'POST') {
        const { radnja, ...credentials } = await body(req);
        if (radnja === 'odjava') {
          auth.logout(req, res);
          return json({ ok: true });
        }
        if (radnja === 'prijava' || radnja === 'registracija') {
          return json(await auth.authenticate(req, res, credentials, radnja === 'registracija'));
        }
        fail(422, 'Izaberi radnju za nalog.');
      }
      if (path === '/api/odjava' && method === 'POST') {
        await body(req);
        auth.logout(req, res);
        return json({ ok: true });
      }
      if (['/api/prijava', '/api/registracija'].includes(path) && method === 'POST') {
        return json(await auth.authenticate(req, res, await body(req), path.endsWith('registracija')));
      }
      const user = auth.current(req);
      if (!user) fail(401, 'Prijavi se da bi sačuvao i pregledao svoje planove.');
      const owner = 'user:' + user.id;
      if (path === '/api/planovi' && method === 'GET') {
        return json(db.prepare('SELECT id, ime, datum_trke, distanca FROM planovi WHERE vlasnik = ? ORDER BY id DESC').all(owner));
      }
      if (path === '/api/planovi' && method === 'POST') {
        const { value, errors } = validatePlan({ ...await body(req), ime: user.korisnicko_ime });
        if (Object.keys(errors).length) return json({ errors }, 422);
        return json({ id: savePlan(db, owner, value) }, 201);
      }
      const route = /^\/api\/planovi\/(\d+)(?:\/(treninzi)(?:\/(\d+))?)?$/.exec(path);
      if (!route) fail(404, 'Putanja nije pronađena.');
      const [, id, collection, trainingID] = route;
      const plan = () => {
        const row = db.prepare('SELECT * FROM planovi WHERE id = ? AND vlasnik = ?').get(id, owner);
        if (!row) fail(404, 'Plan nije pronađen.');
        return row;
      };
      if (collection && method === 'POST' && !trainingID) {
        const data = await body(req);
        const row = plan();
        const datum = today();
        if (datum < row.pocetak || datum > row.datum_trke) fail(422, 'Današnji datum je van plana.');
        const [done, km, minutes, option] = logValues({ ...data, zavrsen: true }, { datum });
        const result = db.prepare(`INSERT OR IGNORE INTO treninzi
          (plan_id, datum, nedelja, tip, trajanje, plan_km, zavrsen, stvarno_km, stvarno_min, opcija)
          VALUES (?, ?, ?, 'Dodatna aktivnost', 0, 0, ?, ?, ?, ?)`).run(id, datum,
          1 + Math.floor(daysBetween(row.pocetak, datum) / 7), done, km, minutes, option);
        if (!result.changes) fail(409, 'Današnji trening već postoji. Uredi ga u rasporedu.');
        return json({ ok: true }, 201);
      }
      if (collection && trainingID && method === 'PATCH') {
        const data = await body(req);
        plan();
        const item = db.prepare('SELECT * FROM treninzi WHERE id = ? AND plan_id = ?').get(trainingID, id);
        if (!item) fail(404, 'Trening nije pronađen.');
        const values = logValues(data, item);
        db.prepare('UPDATE treninzi SET zavrsen = ?, stvarno_km = ?, stvarno_min = ?, opcija = ? WHERE id = ?').run(...values, trainingID);
        return json({ ok: true });
      }
      if (collection && trainingID && method === 'DELETE') {
        plan();
        const item = db.prepare('SELECT * FROM treninzi WHERE id = ? AND plan_id = ?').get(trainingID, id);
        if (!item) fail(404, 'Trening nije pronađen.');
        if (item.plan_km && url.searchParams.get('zapis') === '1') {
          db.prepare("UPDATE treninzi SET zavrsen = 0, stvarno_km = NULL, stvarno_min = NULL, opcija = 'trcanje' WHERE id = ?").run(trainingID);
        } else {
          db.prepare('DELETE FROM treninzi WHERE id = ?').run(trainingID);
        }
        return json({ ok: true });
      }
      if (!collection && method === 'GET') {
        const { vlasnik, ...row } = plan();
        return json({ ...row, treninzi: db.prepare('SELECT * FROM treninzi WHERE plan_id = ? ORDER BY datum').all(id) });
      }
      if (!collection && method === 'PATCH') {
        const data = await body(req);
        plan();
        const name = typeof data.ime === 'string' ? data.ime.trim() : '';
        if (!name || name.length > 60) fail(422, 'Unesi ime od 1 do 60 znakova.');
        db.prepare('UPDATE planovi SET ime = ? WHERE id = ?').run(name, id);
        return json({ ok: true });
      }
      if (!collection && method === 'DELETE') {
        plan();
        db.prepare('DELETE FROM planovi WHERE id = ?').run(id);
        return json({ ok: true });
      }
      fail(405, 'Metoda zahteva nije podržana.');
    } catch (error) {
      if (!error.status) console.error(error);
      json({ message: error.status ? error.message : 'Greška na serveru. Pokušaj ponovo.' }, error.status ?? 500);
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = process.env.HOST ?? '127.0.0.1';
  const port = Number(process.env.PORT ?? 3000);
  makeServer(openDatabase(process.env.DB_PATH ?? 'data/maraton.sqlite'))
    .listen(port, host, () => console.log(`Maraton trener · http://${host}:${port}`));
}
