PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS planovi (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vlasnik TEXT NOT NULL,
  ime TEXT NOT NULL,
  datum_trke TEXT NOT NULL,
  distanca REAL NOT NULL,
  nivo TEXT NOT NULL,
  dana_nedeljno INTEGER NOT NULL,
  dani TEXT NOT NULL,
  dugi_dan INTEGER NOT NULL,
  tempo REAL NOT NULL,
  baza_km REAL NOT NULL,
  pocetak TEXT NOT NULL,
  grad TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS planovi_vlasnik ON planovi(vlasnik);
CREATE TABLE IF NOT EXISTS treninzi (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id INTEGER NOT NULL REFERENCES planovi(id) ON DELETE CASCADE,
  datum TEXT NOT NULL,
  nedelja INTEGER NOT NULL,
  tip TEXT NOT NULL,
  trajanje INTEGER NOT NULL,
  plan_km REAL NOT NULL,
  zavrsen INTEGER NOT NULL DEFAULT 0,
  stvarno_km REAL,
  stvarno_min REAL,
  opcija TEXT NOT NULL DEFAULT 'trcanje',
  UNIQUE(plan_id, datum)
);
CREATE TABLE IF NOT EXISTS korisnici (
  id INTEGER PRIMARY KEY,
  korisnicko_ime TEXT NOT NULL UNIQUE,
  lozinka_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sesije (
  token_hash TEXT PRIMARY KEY,
  korisnik_id INTEGER NOT NULL REFERENCES korisnici(id) ON DELETE CASCADE,
  istice INTEGER NOT NULL
);
