import { useEffect, useRef, useState } from 'react';
import { BookOpen, Copy, FolderOpen } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  najvecaDatoteka,
  podrzan,
  storedDocument,
  type LokalniDokument,
} from './dokument-skladiste.js';
import { sadrzaj, type Pregled } from './citanje-dokumenta.js';
import { PdfStrana } from './PdfStrana.js';
import './beleznica.css';
function procitajDatoteku(datoteka: File) {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const citac = new FileReader();
    citac.onload = () => resolve(citac.result as ArrayBuffer);
    citac.onerror = () => reject(citac.error);
    citac.readAsArrayBuffer(datoteka);
  });
}

export default function Beleznica() {
  const [pregled, postaviPregled] = useState<Pregled>();
  const [zapamcen, postaviZapamcen] = useState<LokalniDokument>();
  const [ucitavanje, postaviUcitavanje] = useState(false);
  const [cuvanje, postaviCuvanje] = useState(false);
  const [poruka, postaviPoruku] = useState('');
  const [greska, postaviGresku] = useState('');
  const [greskaCuvanja, postaviGreskuCuvanja] = useState('');
  const zahtev = useRef(0);

  async function prikazi(dokument: LokalniDokument, redniBroj: number) {
    try {
      const prosirenPregled = await sadrzaj(dokument);
      if (redniBroj === zahtev.current) postaviPregled(prosirenPregled);
      else if (prosirenPregled.format === 'pdf')
        void prosirenPregled.zadatak.destroy();
    } catch {
      if (redniBroj === zahtev.current)
        postaviGresku(
          'Dokument ne može da se pročita. Proveri da li je ispravan i otključan.',
        );
    } finally {
      if (redniBroj === zahtev.current) postaviUcitavanje(false);
    }
  }

  useEffect(() => {
    let aktivan = true;
    const pocetniZahtev = zahtev.current;
    storedDocument()
      .then((dokument) => {
        if (!aktivan || !dokument) return;
        postaviZapamcen(dokument);
        if (pocetniZahtev !== zahtev.current) return;
        postaviUcitavanje(true);
        void prikazi(dokument, pocetniZahtev);
      })
      .catch(() => {
        if (aktivan) postaviGreskuCuvanja('Lokalna memorija nije dostupna.');
      });
    return () => {
      aktivan = false;
      zahtev.current += 1;
    };
  }, []);

  async function otvori(datoteka: File | undefined) {
    if (!datoteka) return;
    const redniBroj = ++zahtev.current;
    postaviPregled(undefined);
    postaviPoruku('');
    postaviGresku('');
    if (!podrzan.test(datoteka.name)) {
      postaviUcitavanje(false);
      postaviGresku('Izaberi Markdown, DOCX ili PDF dokument.');
      return;
    }
    if (datoteka.size > najvecaDatoteka) {
      postaviUcitavanje(false);
      postaviGresku(
        'Datoteka je prevelika. Najveća dozvoljena veličina je 20 MB.',
      );
      return;
    }
    postaviUcitavanje(true);
    try {
      const bytes = await procitajDatoteku(datoteka);
      if (redniBroj === zahtev.current)
        await prikazi({ name: datoteka.name, bytes }, redniBroj);
    } catch {
      if (redniBroj !== zahtev.current) return;
      postaviUcitavanje(false);
      postaviGresku('Datoteka ne može da se otvori.');
    }
  }

  async function zapamti(dokument: LokalniDokument | null) {
    postaviCuvanje(true);
    postaviGreskuCuvanja('');
    try {
      await storedDocument(dokument);
      postaviZapamcen(dokument ?? undefined);
    } catch {
      postaviGreskuCuvanja('Promena nije sačuvana u lokalnoj memoriji.');
    } finally {
      postaviCuvanje(false);
    }
  }

  async function kopiraj() {
    if (!pregled || pregled.format === 'pdf' || !pregled.tekst) return;
    const redniBroj = zahtev.current;
    try {
      await navigator.clipboard.writeText(pregled.tekst);
      if (redniBroj === zahtev.current) postaviPoruku('Tekst je kopiran.');
    } catch {
      if (redniBroj === zahtev.current)
        postaviPoruku(
          'Kopiranje nije dostupno. Možeš označiti tekst i kopirati ga ručno.',
        );
    }
  }

  return (
    <section className="beleznica" aria-labelledby="beleznica-naslov">
      <header className="beleznica-naslov">
        <h1 id="beleznica-naslov">Beležnica</h1>
        <p>
          Otvori beleške o treningu direktno na ovom uređaju. Datoteka ostaje u
          tvom pregledaču.
        </p>
      </header>
      <div className="beleznica-datoteke">
        <label
          className="beleznica-otvori"
          onDragOver={(dogadjaj) => dogadjaj.preventDefault()}
          onDrop={(dogadjaj) => {
            dogadjaj.preventDefault();
            void otvori(dogadjaj.dataTransfer.files[0]);
          }}
        >
          <FolderOpen size={24} aria-hidden="true" />
          <span>Otvori dokument</span>
          <input
            type="file"
            aria-label="Otvori dokument"
            accept=".docx,.md,.markdown,.pdf"
            onChange={(dogadjaj) => {
              void otvori(dogadjaj.currentTarget.files?.[0]);
              dogadjaj.currentTarget.value = '';
            }}
          />
          <small>
            Izaberi ili prevuci Markdown, DOCX ili PDF datoteku do 20 MB.
          </small>
        </label>
        <div className="beleznica-memorija">
          {zapamcen ? (
            <>
              <p>Zapamćen dokument · {zapamcen.name}</p>
              {pregled?.dokument !== zapamcen && (
                <button
                  className="dugme-sporedno"
                  type="button"
                  onClick={() => {
                    const redniBroj = ++zahtev.current;
                    postaviPregled(undefined);
                    postaviPoruku('');
                    postaviGresku('');
                    postaviUcitavanje(true);
                    void prikazi(zapamcen, redniBroj);
                  }}
                >
                  Otvori zapamćeni dokument
                </button>
              )}
              <button
                className="dugme-sporedno"
                type="button"
                disabled={cuvanje}
                onClick={() => void zapamti(null)}
              >
                Ukloni zapamćeni dokument
              </button>
            </>
          ) : (
            <p>Možeš zapamtiti jedan dokument za sledeću posetu.</p>
          )}
          {greskaCuvanja && (
            <p className="beleznica-greska" role="alert">
              {greskaCuvanja}
            </p>
          )}
        </div>
      </div>
      <section
        className="beleznica-pregled"
        aria-label="Pregled dokumenta"
        aria-busy={ucitavanje}
      >
        {greska && (
          <p className="beleznica-greska" role="alert">
            {greska}
          </p>
        )}
        {ucitavanje && <p role="status">Učitavam dokument…</p>}
        {!pregled && !greska && !ucitavanje && (
          <div className="beleznica-prazno">
            <BookOpen size={28} aria-hidden="true" />
            <p>Sadržaj dokumenta pojaviće se ovde.</p>
          </div>
        )}
        {pregled && (
          <article>
            <div className="beleznica-traka">
              <h2>{pregled.dokument.name}</h2>
              {pregled.dokument !== zapamcen && (
                <button
                  className="dugme"
                  type="button"
                  disabled={cuvanje}
                  onClick={() => void zapamti(pregled.dokument)}
                >
                  {zapamcen
                    ? 'Zameni zapamćeni dokument'
                    : 'Zapamti dokument na uređaju'}
                </button>
              )}
              {pregled.format !== 'pdf' && (
                <button
                  className="dugme-sporedno"
                  type="button"
                  disabled={!pregled.tekst}
                  onClick={() => void kopiraj()}
                >
                  <Copy size={17} aria-hidden="true" /> Kopiraj tekst
                </button>
              )}
            </div>
            <p className="beleznica-poruka" role="status">
              {poruka}
            </p>
            {pregled.format === 'pdf' ? (
              <PdfStrana pdf={pregled.pdf} zadatak={pregled.zadatak} />
            ) : pregled.format === 'md' ? (
              <div className="beleznica-markdown">
                <Markdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    img: ({ alt }) => (alt ? <span>{alt}</span> : null),
                    input: ({ node: _node, ...props }) => (
                      <input
                        {...props}
                        aria-label={
                          props.checked ? 'Završeno' : 'Nije završeno'
                        }
                      />
                    ),
                  }}
                >
                  {pregled.tekst}
                </Markdown>
              </div>
            ) : (
              <div className="beleznica-tekst">{pregled.tekst}</div>
            )}
          </article>
        )}
      </section>
    </section>
  );
}
