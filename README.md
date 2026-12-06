# Maraton trener

Veb aplikacija za planiranje pripreme za 5 km, 10 km, polumaraton i maraton. Koristi HTML, CSS Grid i Flexbox, JavaScript, Node.js i SQLite. Projekat nema dodatne npm zavisnosti.

## Pokretanje

Potreban je Node.js 24 ili noviji. U terminalu, iz direktorijuma projekta:

```bash
npm start
```

Otvori [http://127.0.0.1:3000](http://127.0.0.1:3000). Baza `data/maraton.sqlite` i obe tabele kreiraju se pri prvom pokretanju. Testovi se pokreću komandom `npm test`.

## Kako isprobati

Prvo otvori **Nalog** i kreiraj probni nalog.

1. Na početnoj izaberi grad za današnju prognozu.
2. Otvori **Novi plan** i za probu izaberi 5 km, datum najmanje 10 nedelja unapred, početni nivo, tempo 7,5 min/km, 0 km odjednom i tri dana za trening. Uključi i današnji dan ako želiš da odmah isprobaš evidenciju zakazanog treninga.
3. U **Moj plan** otvori tekuću nedelju i evidentiraj probnu kilometražu i vreme. Ako danas nema treninga, koristi **Zabeleži današnju aktivnost**. Pregledaj XP, izmeni rezultat ili obriši zapis. Možeš promeniti ime plana ili obrisati ceo plan.
4. Probaj preblizu trku ili premalo izabranih dana i proveri poruke ispod forme. Provera se izvršava i u pregledaču i na serveru.

## Pravila planera

- Preostale nedelje dobijaju se deljenjem broja dana sa sedam. Poslednji blok može biti nepotpun. Raspored se završava pre dana trke.
- Raspored sadrži lagane i duže treninge. Automatski izbor daje prednost suboti, zatim nedelji. Izbor drugog dana je moguć kroz formu. U nepotpunoj nedelji, ako izabrani dan izostane, koristi se poslednji raspoloživ dan.
- Početna dužina treninga zavisi od toga koliko kilometara možeš da pretrčiš odjednom. Predložena kilometraža raste do približno 10% nedeljno do ograničenja generatora, uz zaokruživanje. Obim se smanjuje tokom poslednje dve nedelje, odnosno tri za maraton. Vreme treninga je okvirna procena. U pripremnim nedeljama cilj za dugo trčanje može biti do 3 sekunde po kilometru brži iz nedelje u nedelju, najviše 15 sekundi po kilometru ukupno i do 4% u odnosu na početni tempo. U nedeljama odmora vraća se na lagani tempo.
- Minimalni broj nedelja, broj dana i potreban početni obim su pravila ovog planera. Spremnost za trku je individualna. Pre početka priprema treba se posavetovati sa lekarom. Maloletni trkači treba da provere i starosne uslove organizatora.
- Čučnjevi se mogu upisati umesto zakazanog laganog trčanja. Upisuju se kao vežba snage sa 0 pređenih kilometara. Svaka evidentirana aktivnost donosi 10 XP.
- Open-Meteo isporučuje najviše 16 dnevnih zapisa, počev od današnjeg dana. Polje za dan trke pokušava da prikaže prognozu kad je do trke manje od 17 dana. Ako traženog dana nema u odgovoru, aplikacija prikazuje da prognoza još nije dostupna. Prognoza može da se promeni. Prognoza za trku je uvek za Beograd. Za današnju prognozu možeš izabrati Niš, Beograd, Novi Sad ili Kragujevac.
- Planovi su vezani za nalog. Ako u istom pregledaču kreiraš nalog dok još imaš stari kolačić prethodne verzije, postojeći planovi se prebacuju na novi nalog. Ranije generisani rasporedi zadržavaju svoje vrednosti. Lozinke se čuvaju kao scrypt heševi, uz sesije koje ističu posle sedam dana.

## Struktura i REST API

Rute za planove zahtevaju prijavu. Novi plan preuzima korisničko ime sa naloga na serveru. Prozor za nalog koristi GET /api/profil za prikaz sesije i POST /api/profil za prijavu, registraciju i odjavu.

`public/` sadrži tri HTML stranice, stil i JavaScript, `server.js` predstavlja HTTP server, a `db.js` i `schema.sql` rade sa SQLite bazom. Planovi i treninzi imaju vezu jedan-prema-više. Plan i njegov raspored se upisuju u jednoj transakciji.

| Metoda | Putanja | Radnja |
|---|---|---|
| GET, POST | /api/planovi | Lista i kreiranje planova |
| GET, PATCH, DELETE | /api/planovi/:id | Pregled, izmena imena/grada i brisanje plana |
| POST | /api/planovi/:id/treninzi | Dodavanje današnje aktivnosti |
| PATCH, DELETE | /api/planovi/:id/treninzi/:treningId | Izmena statusa i rezultata ili brisanje treninga |
| DELETE | /api/planovi/:id/treninzi/:treningId?zapis=1 | Brisanje rezultata uz zadržavanje zakazanog treninga; dodatna aktivnost se briše u celini |

## Git i GitHub

Arhiva sadrži i `maraton-trener.bundle` sa kompletnom Git istorijom. Posle raspakivanja, u terminalu stani u direktorijum koji sadrži arhivu Git istorije:

```bash
git clone maraton-trener.bundle maraton-trener-git
cd maraton-trener-git
git log --oneline --reverse
```

Kreiraj prazan GitHub repozitorijum pod svojim nalogom. U komandi ispod zameni `KORISNIK` i `REPO` pravim nazivima. Push prenosi sve commitove sa već pripremljenim naslovima.

```bash
git remote set-url origin https://github.com/KORISNIK/REPO.git
git push -u origin main
```

| Redosled | Naslov commita | Šta sadrži |
|---|---|---|
| 1 | Postavi Node projekat i SQLite model podataka | package.json, schema.sql, .gitignore |
| 2 | Dodaj validaciju cilja i generator plana treninga | public/logic.js |
| 3 | Poveži SQLite sa API-jem za planove i evidenciju treninga | db.js, server.js |
| 4 | Izradi tri responzivne stranice u tamnoj temi | HTML stranice i CSS |
| 5 | Poveži formu, dnevnik, napredak i vremensku prognozu | public/app.js, public/weather.js |
| 6 | Proveri tok aplikacije i dokumentuj pokretanje | Završne dorade, testovi i README |

| 7 | Dodaj naloge, sesije i proveru vlasništva nad planovima | Autentifikacija i autorizacija |
| 8 | Prilagodi planer Beogradskom maratonu i dodaj ciljni tempo | Forma, prognoza, tempo, stranica naloga i testovi |

| 9 | Otvori nalog u prozoru i preuzmi ime sa sesije | Navigacija, pouzdanije učitavanje i testovi |

Ako radiš sa već popunjenim repozitorijumom, objavi ovu istoriju kao novu granu i pregledaj razlike pre spajanja.

GitHub Pages može da posluži statične fajlove. Za ovu aplikaciju potreban je hosting sa Node.js 24, trajnim diskom za SQLite i HTTPS-om. Na takvom hostingu postavi `HOST=0.0.0.0`, `SECURE_COOKIE=1`, `DB_PATH` na putanju na trajnom disku i koristi `npm start`. Server čita i promenljivu `PORT`.

## Dodatne smernice za Codex

Otvori ovaj direktorijum kao projekat u Codexu i pokreni novu sesiju. Pozovi
`$ponytail` za jednostavniju implementaciju ili `$impeccable` za rad na dizajnu
i upotrebljivosti. Smernice i prateći fajlovi su u `.agents/skills/`.

- Ponytail (DietrichGebert/ponytail, ebd8654)
- Impeccable (pbakaus/impeccable, fd00b34)

Instalacija važi za ovaj projekat. Ponytail-ovi automatski hookovi nisu uključeni.
