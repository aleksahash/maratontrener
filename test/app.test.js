import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { addDays, generatePlan, today, validatePlan, weekday } from '../public/logic.js';
import { openDatabase } from '../db.js';
import { makeServer } from '../server.js';

const input = start => ({
  ime: 'Test trkač', datum_trke: addDays(start, 70), distanca: 5,
  nivo: 'pocetni', tempo: 7.5, km_odjednom: 0, dani: [1, 3, 6], grad: 'nis'
});

test('plan koristi odabrane dane i smanjuje kilometražu pre trke', () => {
  const start = '2026-12-07';
  const data = input(start);
  const { errors, value } = validatePlan(data, start);
  assert.deepEqual(errors, {});
  const rows = generatePlan(value);
  assert.equal(rows.length, 30);
  assert.ok(rows.every(row => data.dani.includes(weekday(row.datum)) && row.datum < data.datum_trke));
  const volume = week => rows.filter(row => row.nedelja === week).reduce((sum, row) => sum + row.plan_km, 0);
  assert.ok(volume(8) > volume(9) && volume(9) > volume(10));
  assert.ok(rows.filter(row => row.tip.startsWith('Dugo')).every(row => weekday(row.datum) === 6));
  const advanced = generatePlan(validatePlan({ ...data, km_odjednom: 5 }, start).value);
  const long = advanced.filter(row => row.tip === 'Dugo trčanje');
  assert.ok(long[1].ciljni_tempo < long[0].ciljni_tempo);
  assert.equal(long.at(-1).ciljni_tempo, long[0].ciljni_tempo);
  const invalid = validatePlan({ ...data, distanca: 42.195, dani: [2], datum_trke: addDays(start, 5) }, start);
  assert.ok(invalid.errors.datum_trke && invalid.errors.dani && invalid.errors.km_odjednom);
});

test('HTTP stranice, validacija, izolacija i CRUD nad SQLite bazom', async t => {
  const db = openDatabase(':memory:');
  const server = makeServer(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const page = await fetch(base);
  assert.equal(page.status, 200);
  const photo = await fetch(base + '/runner.webp');
  assert.equal(photo.headers.get('content-type'), 'image/webp');
  assert.equal(Buffer.from(await photo.arrayBuffer()).toString('ascii', 8, 12), 'WEBP');
  assert.match(await page.text(), /<dialog id="account-dialog"/);
  const oldAccountPage = await fetch(base + '/nalog', { redirect: 'manual' });
  assert.equal(oldAccountPage.status, 302);
  assert.equal(oldAccountPage.headers.get('location'), '/?panel=profil');
  let cookie = '';
  const req = (path, { method = 'GET', body, owner = cookie } = {}) => fetch(base + path, {
    method, headers: { Cookie: owner, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body)
  });
  for (const path of ['/novi-plan', '/moj-plan', '/app.js', '/style.css']) assert.equal((await req(path)).status, 200);
  const collection = '/api/planovi';
  const creds = { korisnicko_ime: 'test-trkac', lozinka: 'lozinka-za-test' };
  assert.equal((await req(collection)).status, 401);
  const registered = await req('/api/profil', { method: 'POST', body: { ...creds, radnja: 'registracija' } });
  assert.equal(registered.status, 200);
  cookie = registered.headers.getSetCookie()[0].split(';')[0];
  assert.equal((await req('/api/prijava', { method: 'POST', body: { ...creds, lozinka: 'neispravna-lozinka' } })).status, 401);
  const other = await req('/api/registracija', { method: 'POST', body: { ...creds, korisnicko_ime: 'drugi-trkac' }, owner: '' });
  assert.equal(other.status, 200);
  const otherCookie = other.headers.getSetCookie()[0].split(';')[0];
  const data = { ...input(today()), dani: [weekday(today()), (weekday(today()) + 2) % 7, (weekday(today()) + 4) % 7] };
  assert.equal((await req(collection, { method: 'POST', body: {} })).status, 422);
  const created = await req(collection, { method: 'POST', body: data });
  assert.equal(created.status, 201);
  const { id } = await created.json();
  const plan = collection + '/' + id;
  assert.equal((await req(plan, { owner: otherCookie })).status, 404);
  const initial = await (await req(plan)).json();
  assert.equal(initial.treninzi.length, 30);
  assert.equal(initial.ime, creds.korisnicko_ime);
  assert.equal((await req(plan, { method: 'PATCH', body: { ime: 'Izmenjeno' } })).status, 200);
  const workout = plan + '/treninzi/' + initial.treninzi[0].id;
  const activity = { stvarno_km: 1.25, stvarno_min: 10, opcija: 'trcanje', zavrsen: true };
  assert.equal((await req(workout, { method: 'PATCH', body: activity })).status, 200);
  let saved = await (await req(plan)).json();
  assert.equal(saved.ime, 'Izmenjeno');
  assert.equal(saved.treninzi[0].stvarno_km, 1.25);
  assert.equal((await req(workout + '?zapis=1', { method: 'DELETE' })).status, 200);
  saved = await (await req(plan)).json();
  assert.equal(saved.treninzi[0].stvarno_km, null);
  assert.equal((await req(workout, { method: 'DELETE' })).status, 200);
  assert.equal((await req(plan + '/treninzi', { method: 'POST', body: activity })).status, 201);
  assert.equal((await req(plan + '/treninzi', { method: 'POST', body: activity })).status, 409);
  assert.equal((await req(plan, { method: 'DELETE' })).status, 200);
  assert.equal((await req('/api/odjava', { method: 'POST', body: {} })).status, 200);
  assert.equal((await req(collection)).status, 401);
  const login = await req('/api/prijava', { method: 'POST', body: creds });
  assert.equal(login.status, 200);
  assert.equal((await req(collection, { owner: login.headers.getSetCookie()[0].split(';')[0] })).status, 200);
  assert.equal(db.prepare('SELECT count(*) AS n FROM treninzi').get().n, 0);
});
