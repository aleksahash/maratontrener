# Ponašanje izvorne aplikacije

Izvorna verzija koristi Node.js, SQLite, tri HTML stranice i JavaScript. Obe početne provere prošle su na Node.js 24.13.0.

| Deo          | Šta proveriti posle migracije                                                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Početna      | Današnji trening, odmor, napredak i veza ka aktivnom planu. Prognoza za izabrani grad i prognoza za datum trke u Beogradu.                                    |
| Novi plan    | Četiri distance, trenutna forma, tempo, izbor dana, dugi trening, nepotpuna nedelja i smanjenje opterećenja pred trku. Datum se računa po vremenu u Beogradu. |
| Moj plan     | Izbor plana preko parametra id, pregled nedelje, ciljni tempo, izmena imena, brisanje, dodatna aktivnost, čučnjevi, evidencija kilometraže, XP i značke.      |
| Nalog        | Registracija, prijava, odjava, trajanje sesije od sedam dana i preuzimanje planova preko starog kolačića pri registraciji.                                    |
| Skladištenje | Četiri SQLite tabele, transakcije pri generisanju rasporeda, jedan trening dnevno po planu i brisanje pripadajućih treninga uz plan.                          |
| Izgled       | Fotografija trkača, tamnoplava pozadina #0a101e, panel #111b2d, tekst #f2f5fa, žuta #ffc107 i narandžasta #ff6b35.                                            |

API koristi /api/profil i starije putanje za nalog. Planovi su pod /api/planovi, a aktivnosti pod /treninzi unutar plana. Brisanje sa parametrom zapis=1 uklanja rezultat zakazanog treninga ili ceo zapis dodatne aktivnosti. Vlasništvo se proverava i za ugnježdene putanje.

Izvorni kod omogućava promenu imena plana. Izbor grada na početnoj odnosi se na današnju prognozu. Izvorna verzija nije imala rad sa dokumentima. Pregled lokalnog dokumenta je dodatak u migraciji.
