import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';

const sessionSeconds = 7 * 86400;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const cookie = (req: IncomingMessage, name: string, pattern: string) => (req.headers.cookie ?? '').match(
  new RegExp(`(?:^|;\\s*)${name}=(${pattern})(?:;|$)`)
)?.[1];
const session = (req: IncomingMessage) => cookie(req, 'maraton_session', '[a-f0-9]{64}');
const legacy = (req: IncomingMessage) => cookie(req, 'maraton', '[a-f0-9-]{36}');
const setCookie = (name: string, value: string, seconds: number) => `${name}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${process.env.SECURE_COOKIE === '1' ? '; Secure' : ''}`;

type User = { id: number; korisnicko_ime: string; email: string | null; ime: string | null };
export const profile = (user: User | undefined | null) => user?.email
  ? { korisnicko_ime: user.korisnicko_ime, ime: user.ime, email: user.email }
  : { korisnicko_ime: user?.korisnicko_ime ?? null };
export function createAuth(db: DatabaseSync, fail: (status: number, message: string) => never) {
  let pending = 0;
  const attempts = new Map<string | undefined, { count: number; until: number }>();
  const dummySalt = randomBytes(16).toString('hex');
  const dummyKey = randomBytes(64);
  async function passwordKey(password: string, salt: string) {
    if (pending >= 2) fail(429, 'Previše zahteva. Pokušaj ponovo uskoro.');
    pending += 1;
    try {
      return await new Promise<Buffer>((resolve, reject) => {
        scrypt(password, salt, 64, { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 ** 2 }, (error, key) => {
          if (error) reject(error);
          else resolve(key);
        });
      });
    } finally {
      pending -= 1;
    }
  }
  function throttle(req: IncomingMessage) {
    const now = Date.now();
    for (const [ip, entry] of attempts) if (entry.until <= now) attempts.delete(ip);
    const ip = req.socket.remoteAddress;
    const attempt = attempts.get(ip) ?? { count: 0, until: now + 60_000 };
    attempts.set(ip, attempt);
    if (++attempt.count > 12) fail(429, 'Previše pokušaja. Sačekaj minut.');
  }
  function current(req: IncomingMessage) {
    const token = session(req);
    if (!token) return null;
    return db.prepare(`SELECT k.id, k.korisnicko_ime, k.email, k.ime FROM sesije s JOIN korisnici k
      ON k.id = s.korisnik_id WHERE s.token_hash = ? AND s.istice > ?`).get(hash(token), Date.now()) as User | undefined;
  }
  function revoke(req: IncomingMessage) {
    const token = session(req);
    if (token) db.prepare('DELETE FROM sesije WHERE token_hash = ?').run(hash(token));
  }
  async function authenticate(req: IncomingMessage, res: ServerResponse, data: Record<string, unknown>, register: boolean) {
    throttle(req);
    const byEmail = data.email !== undefined;
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    const displayName = typeof data.ime === 'string' ? data.ime.trim() : '';
    const username = typeof data.korisnicko_ime === 'string' ? data.korisnicko_ime.trim().toLowerCase() : '';
    const password = data.lozinka;
    if (typeof password !== 'string' || password.length < 12 || password.length > 128)
      fail(422, 'Lozinka mora imati 12–128 znakova.');
    if (byEmail) {
      if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email))
        fail(422, 'Unesi ispravnu adresu e-pošte.');
      if (register && (!displayName || displayName.length > 60))
        fail(422, 'Unesi ime od 1 do 60 znakova.');
    } else if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
      fail(422, 'Korisničko ime mora imati 3–32 znaka (a–z, 0–9, _, . ili -).');
    }
    const existing = (byEmail
      ? db.prepare('SELECT * FROM korisnici WHERE email = ?').get(email)
      : db.prepare('SELECT * FROM korisnici WHERE korisnicko_ime = ? AND email IS NULL').get(username)) as
      (User & { lozinka_hash: string }) | undefined;
    const salt = register ? randomBytes(16).toString('hex') : existing?.lozinka_hash.split(':')[0] ?? dummySalt;
    const key = await passwordKey(password, salt);
    const savedKey = existing ? Buffer.from(existing.lozinka_hash.split(':')[1] ?? '', 'hex') : dummyKey;
    if (!register && (savedKey.length !== key.length || !timingSafeEqual(key, savedKey) || !existing))
      fail(401, byEmail ? 'E-pošta ili lozinka nisu ispravne.' : 'Korisničko ime ili lozinka nisu ispravni.');
    db.exec('BEGIN IMMEDIATE');
    try {
      let user: User | undefined = existing;
      if (register) {
        const name = byEmail ? 'email-' + randomBytes(12).toString('hex') : username;
        const created = db.prepare('INSERT OR IGNORE INTO korisnici (korisnicko_ime, lozinka_hash, email, ime) VALUES (?, ?, ?, ?)')
          .run(name, salt + ':' + key.toString('hex'), byEmail ? email : null, byEmail ? displayName : null);
        if (!created.changes) fail(409, byEmail ? 'E-pošta je već registrovana.' : 'Korisničko ime je zauzeto.');
        user = { id: Number(created.lastInsertRowid), korisnicko_ime: name, email: byEmail ? email : null, ime: byEmail ? displayName : null };
        const previous = legacy(req);
        if (previous) db.prepare('UPDATE planovi SET vlasnik = ? WHERE vlasnik = ?').run('user:' + user.id, previous);
      }
      revoke(req);
      const token = randomBytes(32).toString('hex');
      db.prepare('DELETE FROM sesije WHERE istice <= ?').run(Date.now());
      if (!user) fail(401, 'Podaci za prijavu nisu ispravni.');
      db.prepare('INSERT INTO sesije VALUES (?, ?, ?)').run(hash(token), user.id, Date.now() + sessionSeconds * 1000);
      db.exec('COMMIT');
      const cookies = [setCookie('maraton_session', token, sessionSeconds)];
      if (register) cookies.push(setCookie('maraton', '', 0));
      res.setHeader('Set-Cookie', cookies);
      return profile(user);
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  function logout(req: IncomingMessage, res: ServerResponse) {
    revoke(req);
    res.setHeader('Set-Cookie', setCookie('maraton_session', '', 0));
  }
  return { current, authenticate, logout };
}
