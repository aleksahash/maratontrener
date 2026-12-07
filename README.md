# Maratontrener

Maratontrener je aplikacija na srpskoj latinici za pripremu trke na 5 km, 10 km, polumaratona i maratona.

## Pokretanje u razvoju

Uz Node.js 24 i npm, pokreni iz korena projekta:

```sh
npm ci
npm run dev
```

Otvori adresu koju ispiše Vite. Express obično sluša na portu 3000, a Vite mu prosleđuje zahteve ka API-ju.

## Produkcija

```sh
npm run build
npm start
```

Express poslužuje interfejs i API na istoj adresi. Za produkciju postavi `NODE_ENV=production`, apsolutni `DB_PATH` na trajnom disku i `TRUST_PROXY` na adresu ili opseg svog HTTPS posrednika (na primer `loopback` kada je posrednik na istom računaru). Prvi put postavi i `CREATE_DB=1`, a potom ga ukloni. Direktan pristup Express portu mora biti zatvoren; javni pristup ide samo preko HTTPS posrednika. Produkcija odbija običan HTTP i šalje sesijski kolačić sa `Secure`. Lokalni razvoj koristi `data/maraton.sqlite`, a `SECURE_COOKIE=1` može uključiti bezbedan kolačić i van produkcije.

Šema baze ima verziju. Pre nadogradnje postojeće baze automatski se pravi SQLite rezervna kopija pored baze sa nastavkom `.pre-v...sqlite`; sačuvaj i nezavisnu kopiju na drugom disku prema svom rasporedu pravljenja rezervnih kopija.

## Korišćenje

- Na naslovnoj odaberi **Napravi plan**. Registracija koristi ime, e-poštu i lozinku. Za stariji nalog postoji prijava korisničkim imenom.
- **Pregled** prikazuje današnji trening, naredne termine, ciljnu trku, kilometražu i opterećenje.
- **Plan treninga** prikazuje nedelju ili mesec. Evidentiraj rezultat i napor, označi propušten trening, pomeri budući termin ili prilagodi cilj i raspored.
- **Dnevnik** prikazuje istoriju, subjektivni oporavak, promene opterećenja i ličnu listu za trku.
- **Dan trke** prikazuje procenjene prolaze i vreme cilja, podsetnike iz sačuvanog plana unosa i zajedničku listu pripreme.
- **Vreme za trčanje** prikazuje trenutne uslove i prognozu po satima i danima za izabrano mesto. Preporuka uzima u obzir kišu, temperaturu, vetar, UV i planirani trening. Uslovi i preporuke su informativni; plan se nikad ne menja automatski.
- **Alati** izračunavaju tempo, međuvremena i raspored unosa tečnosti i energije. Prijavljeni korisnik može da sačuva svoj plan unosa.

Prognozu i pretragu mesta obezbeđuje [Open-Meteo](https://open-meteo.com/). Njihov besplatan pristup važi za nekomercijalnu upotrebu; za komercijalnu upotrebu proveri [uslove servisa](https://open-meteo.com/en/terms). Aplikacija ne prikazuje zvanična meteorološka upozorenja.

## Provere

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

## Organizacija

Novi React interfejs je u `src/produkt/`. U `shared/` su ugovori, matematika tempa i pravila pripreme. Express, migracije i SQLite su u `server/`. [Sistem dizajna](DESIGN.md) opisuje paletu i ponašanje prikaza. [OpenDesign pregled](opendesign/index.html) pokreće se iz korena projekta preko lokalnog HTTP servera.
