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

Otvori adresu koju ispiše Vite, obično `http://127.0.0.1:5173`. Aplikacija koristi React i TypeScript, a server koristi Express i SQLite. Interfejs je u `src/`, server u `server/`, a zajednička pravila za plan i tempo u `shared/`.

## Provere

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

## Pokretanje na serveru

Posle `npm run build` pokreni `npm start`. Za lokalni rad koristi se `data/maraton.sqlite`. U produkciji postavi `NODE_ENV=production`, apsolutni `DB_PATH` na trajnom disku i `TRUST_PROXY` na adresu ili opseg HTTPS posrednika. Prvi put postavi `CREATE_DB=1`, pa ga ukloni kad baza nastane. Express port treba da bude dostupan samo posredniku.

Pre migracije postojeće baze server pravi kopiju sa nastavkom `.pre-v...sqlite`. Čuvaj i posebnu rezervnu kopiju baze. Za komercijalnu upotrebu prognoze važe [uslovi Open-Meteo servisa](https://open-meteo.com/en/terms).
