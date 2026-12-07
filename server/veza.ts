import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import pg, { type PoolClient } from 'pg';

type Red = Record<string, unknown>;

export interface Upiti {
  prepare(sql: string): {
    all<T = Red>(...parametri: SQLInputValue[]): Promise<T[]>;
    get<T = Red>(...parametri: SQLInputValue[]): Promise<T | undefined>;
    run(...parametri: SQLInputValue[]): Promise<{ changes: number }>;
  };
  zakljucajRed: string;
}

export interface Baza extends Upiti {
  transakcija<T>(rad: (db: Upiti) => Promise<T>): Promise<T>;
  close(): void | Promise<void>;
}

export function sqlite(db: DatabaseSync): Baza {
  let red = Promise.resolve();
  const redom = <T>(rad: () => Promise<T>) => {
    const rezultat = red.then(rad);
    red = rezultat.then(
      () => undefined,
      () => undefined,
    );
    return rezultat;
  };
  const upiti: Upiti = {
    zakljucajRed: '',
    prepare: (sql) => ({
      all: async <T>(...p: SQLInputValue[]) => db.prepare(sql).all(...p) as T[],
      get: async <T>(...p: SQLInputValue[]) =>
        db.prepare(sql).get(...p) as T | undefined,
      run: async (...p) => ({
        changes: Number(db.prepare(sql).run(...p).changes),
      }),
    }),
  };
  return {
    zakljucajRed: '',
    prepare: (sql) => {
      const u = upiti.prepare(sql);
      return {
        all: <T>(...p: SQLInputValue[]) => redom(() => u.all<T>(...p)),
        get: <T>(...p: SQLInputValue[]) => redom(() => u.get<T>(...p)),
        run: (...p) => redom(() => u.run(...p)),
      };
    },
    transakcija: (rad) =>
      redom(async () => {
        db.exec('BEGIN IMMEDIATE');
        try {
          const rezultat = await rad(upiti);
          db.exec('COMMIT');
          return rezultat;
        } catch (error) {
          if (db.isTransaction) db.exec('ROLLBACK');
          throw error;
        }
      }),
    close: () => db.close(),
  };
}

export async function postgres(
  adresa: string,
  sertifikat?: string,
  opcije: { ca?: string; max?: number } = {},
): Promise<Baza> {
  const url = URL.parse(adresa);
  if (!url?.hostname || !['postgres:', 'postgresql:'].includes(url.protocol))
    throw new Error('DATABASE_URL mora biti važeća Postgres adresa.');
  const ca =
    opcije.ca ?? (sertifikat ? readFileSync(sertifikat, 'utf8') : undefined);
  const lokalno = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  url.searchParams.delete('sslmode');
  url.searchParams.delete('sslrootcert');
  url.searchParams.delete('sslcert');
  url.searchParams.delete('sslkey');
  const pool = new pg.Pool({
    connectionString: url.toString(),
    ssl:
      lokalno && !ca
        ? false
        : {
            rejectUnauthorized: true,
            ca,
          },
    max: opcije.max ?? 4,
    connectionTimeoutMillis: 8000,
  });
  pool.on('error', (error) =>
    console.error(
      'Prekinuta veza sa bazom.',
      'code' in error ? error.code : '',
    ),
  );
  const klijenti = new WeakSet<PoolClient>();
  async function koristi<T>(rad: (client: PoolClient) => Promise<T>) {
    const client = await pool.connect();
    try {
      if (!klijenti.has(client)) {
        await client.query('SET search_path TO maratontrener, pg_catalog');
        klijenti.add(client);
      }
      return await rad(client);
    } finally {
      client.release();
    }
  }

  function upiti(izvrsi: typeof koristi): Upiti {
    return {
      zakljucajRed: ' FOR UPDATE',
      prepare: (sql) => {
        // Svi upiti su statični, a upitnike koristimo samo za parametre.
        let i = 0;
        const upit = sql.replace(/\?/g, () => '$' + ++i);
        return {
          all: <T>(...p: SQLInputValue[]) =>
            izvrsi(async (c) => (await c.query(upit, p)).rows as T[]),
          get: <T>(...p: SQLInputValue[]) =>
            izvrsi(
              async (c) => (await c.query(upit, p)).rows[0] as T | undefined,
            ),
          run: (...p) =>
            izvrsi(async (c) => ({
              changes: (await c.query(upit, p)).rowCount ?? 0,
            })),
        };
      },
    };
  }
  const obicni = upiti(koristi);
  try {
    await obicni.prepare('SELECT id FROM korisnici LIMIT 0').all();
  } catch (error) {
    await pool.end();
    throw error;
  }
  return {
    ...obicni,
    transakcija: (rad) =>
      koristi(async (client) => {
        await client.query('BEGIN');
        try {
          const rezultat = await rad(upiti((r) => r(client)));
          await client.query('COMMIT');
          return rezultat;
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        }
      }),
    close: () => pool.end(),
  };
}
