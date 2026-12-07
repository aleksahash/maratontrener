import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { openDatabase } from '../server/db.js';
import { makeServer } from '../server/index.js';
import { SVE_PUTANJE } from '../shared/putanje.js';

test('Express poslužuje sve putanje aplikacije', async ({ onTestFinished }) => {
  const direktorijum = mkdtempSync(join(tmpdir(), 'maraton-putanje-'));
  writeFileSync(join(direktorijum, 'index.html'), '<h1>Maratontrener</h1>');
  const db = openDatabase(':memory:');
  const server = makeServer(db, direktorijum).listen(0, '127.0.0.1');
  await once(server, 'listening');
  onTestFinished(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    rmSync(direktorijum, { recursive: true, force: true });
  });
  const adresa = server.address();
  if (!adresa || typeof adresa === 'string') throw new Error('Nema porta.');
  for (const putanja of SVE_PUTANJE) {
    const odgovor = await fetch(`http://127.0.0.1:${adresa.port}${putanja}`);
    expect(odgovor.status, putanja).toBe(200);
  }
});
