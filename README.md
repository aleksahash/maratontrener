# Maratontrener

Aplikacija za pripremu trke na 5 km, 10 km, polumaratona ili maratona. Izabereš datum trke i dane kad možeš da trčiš, a aplikacija ti napravi raspored. Posle treninga možeš da upišeš koliko si istrčao i kako si se osećao.

![Početna strana Maratontrenera](docs/pocetna.webp)

## Šta možeš da koristiš

- Plan po nedeljama ili mesecima, sa pregledom današnjeg i sledećih treninga.
- Dnevnik sa rezultatima i oporavkom.
- Kalkulator tempa, međuvremena i raspored okrepe za dan trke.
- Vremensku prognozu za mesto gde trčiš i svetlu ili tamnu temu.

Kalkulator možeš da koristiš bez naloga. Prijavi se za plan, dnevnik i prognozu uz trening. Prognozu daje [Open-Meteo](https://open-meteo.com/).

## Kako da pokreneš projekat

Potreban je Node.js 24.

```sh
npm ci
npm run dev
```

Otvori adresu koju ispiše Vite, obično `http://127.0.0.1:5173`. Aplikacija koristi React i TypeScript, a server koristi Express sa SQLite ili PostgreSQL bazom. Interfejs je u `src/`, server u `server/`, a zajednička pravila za plan i tempo u `shared/`.

## Provere

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

## Pokretanje na serveru

Posle `npm run build` pokreni `npm start`. Lokalni SQLite koristi `data/maraton.sqlite`. U produkciji postavi `NODE_ENV=production` i `TRUST_PROXY` na adresu ili opseg HTTPS posrednika. Uz SQLite koristi apsolutni `DB_PATH` na trajnom disku. Prvi put postavi `CREATE_DB=1`, pa ga ukloni kad baza nastane. Express port treba da bude dostupan samo posredniku.

Pre migracije postojeće baze server pravi kopiju sa nastavkom `.pre-v...sqlite`. Čuvaj i posebnu rezervnu kopiju baze. Za komercijalnu upotrebu prognoze važe [uslovi Open-Meteo servisa](https://open-meteo.com/en/terms).

## Supabase

Server koristi PostgreSQL kada je podešen `DATABASE_URL`. Na Supabase-u može da koristi direktnu vezu ili **Session pooler**. Za proveru TLS sertifikata postavi `SUPABASE_CA_FILE` na putanju do CA sertifikata iz Supabase podešavanja. Sesije i postojeće lozinke i dalje obrađuje Express.

Na novoj bazi pokreni SQL migracije iz `supabase/migrations/` redom. Za server koristi ulogu `maraton_app` sa zasebnom lozinkom. Adresa za prijavu kroz Session pooler ima korisnika `maraton_app.<project-ref>`. `DATABASE_URL` i lozinke pripadaju podešavanjima servera. Lokalno možeš da postaviš `MARATON_ENV_FILE` na putanju do privatnog fajla sa tim vrednostima.

Postojeće SQLite podatke možeš jednom da preneseš u praznu Supabase bazu. Za prenos koristi administratorsku vezu. Skripta čita SQLite bazu bez izmena, prebacuje naloge, planove, treninge i dnevnik u jednoj transakciji i preskače stare sesije.

```sh
npx tsx --env-file=/putanja/do/supabase-admin.env scripts/prenesi-sqlite.ts data/maraton.sqlite
```

## Objava na Netlify-u

Maratontrener je dostupan na [maratontrener.netlify.app](https://maratontrener.netlify.app/). Netlify služi statički sajt, a zahteve na `/api/` obrađuje Netlify Function koja koristi postojeću Supabase bazu.

U produkcijskim promenljivama projekta server koristi `DATABASE_URL` i `SUPABASE_CA_BASE64` (CA sertifikat kodiran u Base64). Funkcija koristi Node.js 24, podešen preko `AWS_LAMBDA_JS_RUNTIME`.

Za objavu iz lokalnog repozitorijuma pokreni:

```sh
npx netlify-cli deploy --prod --site a34a3cf8-46d2-479f-ae26-1205d58d99b5
```
