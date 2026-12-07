import type { Baza } from './veza.js';
import type { Dnevnik, Okrepa, Oporavak } from '../shared/contracts.js';
import { today, validDate } from '../shared/logic.js';

const defaultOkrepa = { trajanje: 90, tecnost: 20, energija: 35 };
const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value >= min &&
  value <= max;

export function makeDnevnik(
  db: Baza,
  fail: (status: number, message: string) => never,
) {
  async function read(user: number): Promise<Dnevnik> {
    const oporavak = await db
      .prepare(
        'SELECT datum, san, zamor, osecaj FROM oporavak WHERE korisnik_id = ? ORDER BY datum DESC',
      )
      .all<Oporavak>(user);
    const prefs = await db
      .prepare(
        'SELECT okrepa, lista_trke FROM postavke_dnevnika WHERE korisnik_id = ?',
      )
      .get<{ okrepa: string; lista_trke: string }>(user);
    return {
      oporavak,
      okrepa: prefs ? JSON.parse(prefs.okrepa) : defaultOkrepa,
      listaTrke: prefs ? JSON.parse(prefs.lista_trke) : [],
    };
  }

  function recovery(input: unknown): Oporavak {
    const { datum, san, zamor, osecaj } =
      input && typeof input === 'object'
        ? (input as Record<string, unknown>)
        : {};
    if (
      !validDate(datum) ||
      datum > today() ||
      !inRange(san, 0, 24) ||
      !inRange(zamor, 1, 10) ||
      !Number.isInteger(zamor) ||
      !inRange(osecaj, 1, 10) ||
      !Number.isInteger(osecaj)
    )
      fail(
        422,
        'Unesi datum do danas, 0–24 sata sna i ocene zamora i osećaja od 1 do 10.',
      );
    return { datum, san, zamor, osecaj };
  }

  function fueling(input: unknown): Okrepa {
    const { trajanje, tecnost, energija } =
      input && typeof input === 'object'
        ? (input as Record<string, unknown>)
        : {};
    if (
      !inRange(trajanje, 1, 1440) ||
      !Number.isInteger(trajanje) ||
      !inRange(tecnost, 0, 1440) ||
      !Number.isInteger(tecnost) ||
      !inRange(energija, 0, 1440) ||
      !Number.isInteger(energija)
    )
      fail(
        422,
        'Unesi trajanje od 1 do 1440 minuta i razmake za okrepu od 0 do 1440 minuta.',
      );
    return { trajanje, tecnost, energija };
  }

  async function write(
    user: number,
    changes: Record<string, unknown>,
  ): Promise<Dnevnik> {
    const { oporavak, okrepa, listaTrke } = changes;
    if (
      oporavak === undefined &&
      okrepa === undefined &&
      listaTrke === undefined
    )
      fail(422, 'Izaberi stavku dnevnika.');
    if (
      oporavak !== undefined &&
      (!Array.isArray(oporavak) || oporavak.length > 366)
    )
      fail(422, 'Dnevnik može da primi do 366 unosa odjednom.');
    if (
      listaTrke !== undefined &&
      (!Array.isArray(listaTrke) ||
        listaTrke.length > 100 ||
        listaTrke.some(
          (item) =>
            typeof item !== 'string' || !item.trim() || item.length > 100,
        ))
    )
      fail(422, 'Lista može imati do 100 stavki dužine od 1 do 100 znakova.');
    const daily = oporavak?.map(recovery);
    const fuel = okrepa === undefined ? undefined : fueling(okrepa);
    await db.transakcija(async (db) => {
      if (daily?.length) {
        const save = db.prepare(`INSERT INTO oporavak VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(korisnik_id, datum) DO UPDATE SET san = excluded.san, zamor = excluded.zamor, osecaj = excluded.osecaj`);
        for (const item of daily)
          await save.run(user, item.datum, item.san, item.zamor, item.osecaj);
      }
      if (fuel)
        await db
          .prepare(
            `INSERT INTO postavke_dnevnika (korisnik_id, okrepa) VALUES (?, ?)
        ON CONFLICT(korisnik_id) DO UPDATE SET okrepa = excluded.okrepa`,
          )
          .run(user, JSON.stringify(fuel));
      if (listaTrke !== undefined)
        await db
          .prepare(
            `INSERT INTO postavke_dnevnika (korisnik_id, lista_trke) VALUES (?, ?)
        ON CONFLICT(korisnik_id) DO UPDATE SET lista_trke = excluded.lista_trke`,
          )
          .run(user, JSON.stringify(listaTrke));
    });
    return read(user);
  }

  return { read, write };
}
