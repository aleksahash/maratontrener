# Plan migracije Maraton trenera

Cilj je zadržati postojeće tokove, podatke i paletu uz prelazak na TypeScript, Express, React i Vite. [Popis ponašanja](migration-audit.md) služi kao osnova za proveru.

1. Prebaciti pravila planera, autentifikaciju i SQLite na TypeScript. Pokrenuti postojeće provere pod Vitestom i dodati proveru otvaranja starije baze.
2. Prebaciti HTTP rute na Express uz iste putanje, odgovore i kolačiće. Razvoj pokreće Vite i Express paralelno, a Express u produkciji poslužuje izgrađeni React.
3. Zameniti ručno sastavljanje DOM-a React komponentama za početnu, novi plan, raspored i nalog. Zadržati postojeće URL-ove, fotografiju, paletu i tekst. Proveriti greške, fokus i prikaz na uskim ekranima.
4. Dodati lokalni pregled dokumenata. Markdown koristi GFM, DOCX prikazuje izdvojeni tekst, a PDF prikazuje stranice. Sadržaj ostaje u pregledaču i ne ulazi u plan treninga.
5. Proveriti tipove, produkcijsku izgradnju, Vitest i Playwright sa axe proverom, pa ažurirati uputstvo za pokretanje. Poslati proverene celine na GitHub kako se završavaju.
