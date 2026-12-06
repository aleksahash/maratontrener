# Maraton trener

Aplikacija na srpskom za pripremu trke na 5 km, 10 km, polumaratona ili maratona. Trkač bira datum, tempo i dane za trening. U svom rasporedu beleži aktivnosti, prati kilometražu i menja rezultate.

## Razvoj

Potreban je Node.js 24 i npm. Iz direktorijuma projekta pokreni:

```sh
npm ci
npm run dev
```

Otvori adresu koju ispiše Vite (obično http://127.0.0.1:5173). Express podrazumevano sluša na portu 3000. Vite prosleđuje zahteve ka API-ju i staroj putanji za nalog.

## Produkcija

```sh
npm run build
npm start
```

Express poslužuje izgrađeni interfejs i API na istoj adresi. Podrazumevana baza je `data/maraton.sqlite`. Za postojeću instalaciju koristi istu datoteku baze i napravi njenu rezervnu kopiju pre nadogradnje. Za postavljanje na server koristi trajni disk, HTTPS i `SECURE_COOKIE=1`. Adresu, port i putanju baze podešavaju `HOST`, `PORT` i `DB_PATH`.

## Korišćenje

1. Na naslovnoj strani izaberi **Napravi plan treninga**, zatim se prijavi ili kreiraj nalog. Otvoriće se obrazac za plan. Prijava iz glavne navigacije otvara **Pregled**.
2. U delu **Novi plan** odaberi trku, trenutni nivo, tempo, početnu kilometražu i dane treninga. Planer uzima u obzir dužinu priprema i smanjuje obim pred trku.
3. U delu **Moj plan** izaberi nedelju ili prikaži ceo raspored. Možeš izmeniti ili obrisati zapis, zameniti lagani trening čučnjevima, uneti dodatnu današnju aktivnost, preimenovati ili obrisati plan. Svaka upisana aktivnost donosi 10 XP.
4. Na **Pregledu** vidi današnji trening, napredak, kilometražu i propuštene treninge u poslednjih sedam dana. Izbor grada za prognozu ostaje sačuvan u pregledaču. Prognoza za dan trke odnosi se na Beograd i zavisi od dostupnih podataka servisa Open-Meteo.
5. U javnom **Kalkulatoru tempa** izaberi distancu, vreme i dužinu deonice. Dobićeš prosečan tempo i prolazna vremena za ravnomernu trku.
6. U delu **Dokumenti** otvori lokalni Markdown ili DOCX. Dokument se obrađuje u pregledaču. Tekst možeš da kopiraš, a poslednji dokument sačuvaš na uređaju.

## Provere

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

## Organizacija koda

- `server/` sadrži Express rute, naloge, sesije, SQLite upite i šemu.
- `shared/` sadrži pravila planera i tipove koje koriste server i interfejs.
- `src/` sadrži React stranice, komponente i stilove.
- `test/` sadrži jedinične i integracione provere, a `e2e/` scenarije u pregledaču.
