# Provera koda i bezbednosti

Provereno 7. decembra 2026. Maratontrener je javna Express aplikacija sa React klijentom, SQLite bazom i lokalnim pregledom dokumenata. Za procenu opterećenja pretpostavljen je jedan Node proces iza HTTPS posrednika i mali broj istovremenih korisnika. Pregledani su server, deljena pravila, ekrani, testovi, konfiguracija, zavisnosti i upotreba fajlova u repozitorijumu. Nije proverena stvarna produkciona konfiguracija.

**Stanje posle ispravki:** Stavke 1–11 su obrađene. Produkciono pokretanje i prijava su učvršćeni, baza ima verzionisane migracije i kopiju pre nadogradnje, putanje i pravila statusa su deljeni, beležnica i rute planova su razdvojene, veliki ekrani imaju izdvojene delove, a svetla i tamna tema koriste zajedničke tokene za ponavljane površine. GitHub CI pokreće typecheck, Vitest, build i Playwright. Ostatak teksta čuva prvobitne nalaze i razloge za promene; brojevi redova se odnose na stanje pre ispravki. Stvarna produkciona konfiguracija i rad GitHub CI-ja proveravaju se pri postavljanju i prvom pokretanju toka.

## Mora da se ispravi pre ozbiljnije javne upotrebe

1. **Prijava ograničava sve korisnike zajedno** (`server/auth.ts:19-43`). Brojač pokušaja koristi `req.socket.remoteAddress`, pa iza jednog obrnutog posrednika svi korisnici mogu deliti limit od 12 pokušaja u minutu. Istovremeno se obrađuju najviše dve provere lozinke, a treća odmah dobija 429. Koristiti adresu iz _pouzdanog_ posrednika i proveriti limit po adresi i nalogu; skupu proveru lozinke rasporediti tako da nekoliko istovremenih prijava ne blokira sve korisnike. Dodati test koji simulira posrednika i istovremene prijave.

2. **Relativne putanje mogu otvoriti praznu bazu** (`server/index.ts:52,246-249`, `server/db.ts:7-9`). Ako se `node /putanja/do/dist/server/index.js` pokrene iz drugog radnog direktorijuma, podrazumevani `data/maraton.sqlite` se kreira na novom mestu, a `dist/client` se traži na pogrešnom mestu. Postojeći podaci izgledaju kao da su nestali. Putanju klijenta vezati za modul; u produkciji zahtevati apsolutni `DB_PATH`, proveriti da očekivana baza postoji i napraviti rezervnu kopiju pre migracije.

3. **Bezbedan kolačić zavisi od ručnog podešavanja** (`server/auth.ts:12`, `README.md:23`). `Secure` se dodaje samo kada je `SECURE_COOKIE=1`; pogrešno podešena javna instalacija može poslati sesiju preko HTTP-a. Pri produkcionom pokretanju zahtevati HTTPS iza poznatog posrednika i podrazumevano slati `Secure`; ostaviti jasno ograničen lokalni HTTP režim. Proveriti odgovor `Set-Cookie` u produkcionom testu. [OWASP preporuka za sesije](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

## Treba srediti

4. **Migracije se izvršavaju pri svakom startu bez verzije** (`server/db.ts:10-29`). Kod proverava postojanje kolona i odmah menja šemu. Nova migracija može zahtevati prepravku više uslovnih grana, a test pokriva samo jednu staru šemu (`test/stara-baza.test.ts`). Uvesti numerisane, transakcione migracije i testirati nad kopijama svih podržanih verzija baze. Pre produkcione migracije obezbediti rezervnu kopiju.

5. **Lista stranica postoji na dva mesta** (`src/main.tsx:39-51,183-201`, `server/index.ts:220-223`). Nova React putanja može raditi posle klika, ali će direktno otvaranje ili osvežavanje dati serverski 404 ako nije dodata u Express. Jedan deljeni skup javnih putanja treba da koriste obe strane; test treba da otvori svaku putanju direktno.

6. **Raspored i pregled ponavljaju pravila i učitavanje plana** (`src/produkt/Raspored.tsx:14-15,22-75`, `src/produkt/podaci.ts:17-49`, `src/produkt/Pregled.tsx:16-17`). `Raspored` ponavlja pozive `listPlans` i `getPlan` koji već postoje u `usePlanPodaci`, dok oba ekrana računaju status treninga sa različitim tekstom. Jedan izvor za učitavanje i jedno pravilo za status sprečavaju da isti trening dobije različito značenje posle promene. Tekst oznake može ostati prilagođen ekranu.

7. **Beležnica spaja čuvanje, parsiranje i prikaz** (`src/produkt/Beleznica.tsx:14-59,62-113,124-269`). IndexedDB, DOCX/PDF/Markdown obrada, platno i stanje cele stranice dele jedan fajl. Kada se promeni format dokumenta, lako je prevideti životni ciklus PDF zadatka ili lokalnog zapisa. Izdvojiti skladištenje i čitanje u dva modula, a `PdfStrana` u komponentu; postojeći testovi već pokrivaju te granice.

8. **Rute za planove i treninge dele veliki serverski tok** (`server/index.ts:117-218`). Prijava i dnevnik već imaju zasebne module, ali čitanje, brisanje, preimenovanje, pomeranje i beleženje treninga ostaju u ulaznom fajlu. Ovo otežava pregled provere vlasništva pri novoj ruti. Zadržati `server/index.ts` kao ulaz i izdvojiti ruter planova i treninga; postojeće funkcije `plan` i `workout` treba da ostanu zajednička provera vlasništva.

9. **Tamna tema mora da nadjačava tvrdo upisane boje** (`src/produkt/tema.css`, `src/produkt/javni-deo.css`, `src/produkt/vreme.css`, `src/produkt/novi-plan.css`). Nova kartica sa bojom upisanom direktno u lokalni CSS može ostati svetla ili nečitljiva u tamnoj temi. To se već desilo na uvodnoj kartici pregleda tokom vizuelne provere. Uvesti semantičke tokene za podlogu, tekst, ivicu i naglašenu površinu; lokalni stilovi neka koriste tokene, a tema neka menja njihove vrednosti.

10. **Veliki ekrani imaju više poslova u jednoj komponenti** (`src/produkt/Raspored.tsx:22-370`, `src/produkt/NoviPlan.tsx:20-210`). `Raspored` upravlja izborom plana, kalendarom, istorijom, uređivanjem treninga i prilagođavanjem plana; `NoviPlan` upravlja koracima, proverom podataka, pregledom i slanjem. Postojeće unutrašnje komponente `Detalji` i `Prilagodi` premestiti uz sopstvene testove; korake novog plana izdvojiti samo na granicama obrasca. Ne praviti komponente od svakog kratkog bloka prikaza.

11. **Provere nisu vezane za GitHub promene** (`package.json:9-15`). Skripte za TypeScript, Vitest, build i Playwright postoje, ali repozitorijum nema `.github/workflows` koji bi ih pokretao pri slanju na `main`. Promena može proći bez automatske provere ako se lokalni korak preskoči. Dodati jedan CI tok sa postojećim komandama i čuvati izveštaj Playwright-a pri padu.

## Bezbednosna napomena

API koristi parametrizovane SQL upite, slučajne tokene sesije, `HttpOnly` i `SameSite=Strict` kolačić, ograničenje veličine JSON zahteva i proveru vlasništva nad planom. Markdown ne prikazuje sirovi HTML, a udaljene slike su zamenjene tekstom. Nije nađen neposredan SQL injection ili XSS put u pregledanim tokovima. `Sec-Fetch-Site` sam ne razlikuje pouzdan i nepouzdan poddomen (`server/index.ts:66-71`), pa pri budućim promenama API-ja treba zadržati obavezni JSON i dodati proveru `Origin` za zahteve koji menjaju podatke. Trenutni JSON zahtevi zahtevaju CORS preflight, što umanjuje rizik od običnog CSRF napada. [OWASP smernice za CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

`npm audit` prijavljuje 0 poznatih ranjivosti za zaključane produkcione i razvojne zavisnosti na dan provere. To ne potvrđuje bezbednost sopstvenog koda niti produkcione konfiguracije.

## Uklonjeno i zadržano

Uklonjeni su `src/Documents.tsx`, koji je samo ponovo izvozio aktivnu beležnicu, i osam font datoteka za Archivo Narrow, Atkinson Hyperlegible Next i Saira Condensed, uz njihove tri licence. Testovi sada direktno uvoze `src/produkt/Beleznica.tsx`. `design/korak` je izvor za video, a `opendesign` je dokumentovani sistem dizajna koji aplikacija uvozi; ostavljeni su. Zadržane su i stare API putanje i migraciona dokumentacija zbog kompatibilnosti.

## Redosled do stabilnije produkcije

1. Učvrstiti produkciono pokretanje: apsolutna baza, rezervna kopija, HTTPS i `Secure` sesija.
2. Ispraviti limit prijave iza posrednika i dodati testove za više istovremenih korisnika.
3. Uvesti verzionisane migracije, direktno otvaranje svih javnih putanja u testovima i GitHub CI.
4. Ukloniti ponavljanje učitavanja/statusa i razdvojiti beležnicu, zatim domenske rute.
5. Postepeno zameniti tvrdo upisane boje tokenima pri sledećim izmenama ekrana.

Prvo rešiti stavke 1–3. Ostale raditi uz redovne izmene, bez opšteg prepisivanja aplikacije.
