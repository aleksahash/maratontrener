import { once } from 'node:events';
import { expect, test } from 'vitest';
import { makeServer } from '../server/index.js';
import { openDatabase } from '../server/db.js';
import { addDays, today, weekday } from '../shared/logic.js';
import type { Dnevnik, Plan } from '../shared/contracts.js';

test('dnevnik je privatan, a izmena rasporeda čuva evidentirane treninge', async ({
  onTestFinished,
}) => {
  const db = openDatabase(':memory:');
  const server = makeServer(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  onTestFinished(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
    db.close();
  });
  const address = server.address();
  if (!address || typeof address === 'string')
    throw new Error('Server nema port.');
  const request = (path: string, cookie = '', method = 'GET', body?: object) =>
    fetch('http://127.0.0.1:' + address.port + '/api' + path, {
      method,
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
  const register = async (korisnicko_ime: string) => {
    const response = await request('/registracija', '', 'POST', {
      korisnicko_ime,
      lozinka: 'lozinka-za-dnevnik',
    });
    expect(response.status).toBe(200);
    return response.headers.getSetCookie()[0].split(';')[0];
  };
  expect((await request('/dnevnik')).status).toBe(401);
  const owner = await register('prvi-trkac');
  const credentials = {
    ime: 'Drugi trkač',
    email: 'Trkac@Primer.rs',
    lozinka: 'lozinka-za-dnevnik',
  };
  const registration = await request('/profil', '', 'POST', {
    radnja: 'registracija',
    ...credentials,
  });
  expect(registration.status).toBe(200);
  expect(await registration.json()).toMatchObject({
    ime: credentials.ime,
    email: 'trkac@primer.rs',
  });
  expect(
    (
      await request('/registracija', '', 'POST', {
        ...credentials,
        email: 'trkac@primer.rs',
      })
    ).status,
  ).toBe(409);
  const login = await request('/profil', '', 'POST', {
    radnja: 'prijava',
    email: credentials.email,
    lozinka: credentials.lozinka,
  });
  expect(login.status).toBe(200);
  const other = login.headers.getSetCookie()[0].split(';')[0];
  expect(await (await request('/profil', other)).json()).toMatchObject({
    ime: credentials.ime,
    email: 'trkac@primer.rs',
  });
  const oporavak = { datum: today(), san: 7.5, zamor: 3, osecaj: 7 };
  const okrepa = { trajanje: 120, tecnost: 15, energija: 50 };
  const listaTrke = ['Patike', 'Startni broj'];
  expect(
    (await request('/dnevnik/oporavak', owner, 'PUT', oporavak)).status,
  ).toBe(200);
  expect(
    (await request('/dnevnik/oporavak', owner, 'PUT', { ...oporavak, san: 25 }))
      .status,
  ).toBe(422);
  expect((await request('/dnevnik/okrepa', owner, 'PUT', okrepa)).status).toBe(
    200,
  );
  expect(
    (await request('/dnevnik/lista-trke', owner, 'PUT', { listaTrke })).status,
  ).toBe(200);
  const journal: Dnevnik = await (await request('/dnevnik', owner)).json();
  expect(journal).toEqual({ oporavak: [oporavak], okrepa, listaTrke });
  const yesterday = { ...oporavak, datum: addDays(today(), -1) };
  const merged = await request('/dnevnik', owner, 'PUT', {
    oporavak: [yesterday],
  });
  expect(await merged.json()).toEqual({
    oporavak: [oporavak, yesterday],
    okrepa,
    listaTrke,
  });
  expect(await (await request('/dnevnik', other)).json()).toMatchObject({
    oporavak: [],
    listaTrke: [],
  });

  const start = today();
  const datum_trke = addDays(start, 70);
  const { id } = await (
    await request('/planovi', owner, 'POST', {
      datum_trke,
      distanca: 5,
      nivo: 'pocetni',
      tempo: 7,
      km_odjednom: 2,
      dani: [0, 2, 4].map((offset) => (weekday(start) + offset) % 7),
    })
  ).json();
  const path = '/planovi/' + id;
  const initial: Plan = await (await request(path, owner)).json();
  const [first, second, third] = initial.treninzi;
  const firstPath = path + '/treninzi/' + first.id;
  const completed = {
    zavrsen: true,
    opcija: 'trcanje',
    stvarno_km: 2,
    stvarno_min: 15,
    napor: 6,
  };
  expect(
    (
      await request(firstPath, owner, 'PATCH', {
        ...completed,
        stvarno_min: [15],
      })
    ).status,
  ).toBe(422);
  expect((await request(firstPath, owner, 'PATCH', completed)).status).toBe(
    200,
  );
  const secondPath = path + '/treninzi/' + second.id;
  expect(
    (await request(secondPath, other, 'PATCH', { datum: addDays(start, 3) }))
      .status,
  ).toBe(404);
  expect(
    (await request(secondPath, owner, 'PATCH', { datum: third.datum })).status,
  ).toBe(409);
  expect(
    (await request(secondPath, owner, 'PATCH', { datum: addDays(start, 3) }))
      .status,
  ).toBe(200);
  expect(
    (await request(path + '/prilagodi', owner, 'POST', { tempo: 8 })).status,
  ).toBe(200);
  const adjusted: Plan = await (await request(path, owner)).json();
  expect(adjusted.treninzi[0]).toMatchObject({
    id: first.id,
    zavrsen: 1,
    napor: 6,
    ciljni_tempo: first.ciljni_tempo,
  });
  expect(adjusted.treninzi[1]).toMatchObject({
    id: second.id,
    datum: addDays(start, 3),
    ciljni_tempo: 540,
  });
  expect(
    (await request(firstPath, owner, 'PATCH', { zavrsen: 2 })).status,
  ).toBe(200);
  expect(
    (await request(path + '/prilagodi', owner, 'POST', { odmor: true })).status,
  ).toBe(200);
  const rested: Plan = await (await request(path, owner)).json();
  expect(rested.treninzi[0]).toMatchObject({
    id: first.id,
    zavrsen: 2,
    napor: null,
    stvarno_km: null,
  });
  expect(rested.treninzi.some((workout) => workout.id === second.id)).toBe(
    false,
  );
  const movedDate = addDays(start, 6);
  expect(
    (
      await request(path + '/treninzi/' + third.id, owner, 'PATCH', {
        datum: movedDate,
      })
    ).status,
  ).toBe(200);
  const changedDays = [1, 3, 5].map((offset) => (weekday(start) + offset) % 7);
  const changedDate = addDays(start, 77);
  expect(
    (
      await request(path + '/prilagodi', owner, 'POST', {
        dani: changedDays,
        datum_trke: changedDate,
        tempo: 9,
      })
    ).status,
  ).toBe(200);
  const regenerated: Plan = await (await request(path, owner)).json();
  expect(regenerated.datum_trke).toBe(changedDate);
  expect(regenerated.treninzi[0]).toMatchObject({ id: first.id, zavrsen: 2 });
  expect(
    regenerated.treninzi.find((item) => item.id === third.id),
  ).toMatchObject({
    datum: movedDate,
    plan_km: third.plan_km,
    ciljni_tempo: (third.ciljni_tempo ?? 0) + 120,
  });
  expect(
    regenerated.treninzi
      .slice(1)
      .every(
        (item) =>
          item.id === third.id || changedDays.includes(weekday(item.datum)),
      ),
  ).toBe(true);
});
