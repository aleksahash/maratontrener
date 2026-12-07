import { useEffect, useRef, useState } from 'react';
import { BookOpen, Copy, FolderOpen } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import './beleznica.css';

type LokalniDokument = { name: string; bytes: ArrayBuffer };
type Pregled = { dokument: LokalniDokument; format: 'md' | 'docx'; tekst: string };
const podrzan = /\.(md|markdown|docx)$/i;

export function storedDocument(promena?: LokalniDokument | null): Promise<LokalniDokument | undefined> {
  return new Promise((resolve, reject) => {
    const otvaranje = indexedDB.open('maraton-trener-dokumenti', 1);
    otvaranje.onupgradeneeded = () => otvaranje.result.createObjectStore('dokumenti');
    otvaranje.onerror = () => reject(otvaranje.error);
    otvaranje.onsuccess = () => {
      const baza = otvaranje.result;
      const transakcija = baza.transaction('dokumenti', 'readwrite');
      const dokumenti = transakcija.objectStore('dokumenti');
      let sacuvan: LokalniDokument | undefined;
      if (promena === undefined) {
        const citanje = dokumenti.get('poslednji');
        citanje.onsuccess = () => {
          const dokument = citanje.result;
          if (typeof dokument?.name === 'string' && podrzan.test(dokument.name)
            && Object.prototype.toString.call(dokument.bytes) === '[object ArrayBuffer]') sacuvan = dokument;
          else if (dokument !== undefined) dokumenti.delete('poslednji');
        };
      } else if (promena === null) dokumenti.delete('poslednji');
      else dokumenti.put(promena, 'poslednji');
      transakcija.oncomplete = () => { baza.close(); resolve(sacuvan); };
      transakcija.onabort = () => { baza.close(); reject(transakcija.error); };
    };
  });
}

async function sadrzaj(dokument: LokalniDokument): Promise<Pregled> {
  if (!/\.docx$/i.test(dokument.name)) {
    return { dokument, format: 'md', tekst: new TextDecoder().decode(dokument.bytes) };
  }
  const { default: mammoth } = await import('mammoth/mammoth.browser.min.js');
  const rezultat = await mammoth.extractRawText({ arrayBuffer: dokument.bytes });
  return { dokument, format: 'docx', tekst: rezultat.value };
}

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
    } catch {
      if (redniBroj === zahtev.current) postaviGresku('Dokument ne može da se pročita. Proveri da li je ispravan i otključan.');
    } finally {
      if (redniBroj === zahtev.current) postaviUcitavanje(false);
    }
  }

  useEffect(() => {
    let aktivan = true;
    const pocetniZahtev = zahtev.current;
    storedDocument().then(dokument => {
      if (!aktivan || !dokument) return;
      postaviZapamcen(dokument);
      if (pocetniZahtev !== zahtev.current) return;
      postaviUcitavanje(true);
      void prikazi(dokument, pocetniZahtev);
    }).catch(() => { if (aktivan) postaviGreskuCuvanja('Lokalna memorija nije dostupna.'); });
    return () => { aktivan = false; zahtev.current += 1; };
  }, []);

  async function otvori(datoteka: File | undefined) {
    if (!datoteka) return;
    const redniBroj = ++zahtev.current;
    postaviPregled(undefined);
    postaviPoruku('');
    postaviGresku('');
    if (!podrzan.test(datoteka.name)) {
      postaviUcitavanje(false);
      postaviGresku('Izaberi Markdown ili DOCX dokument.');
      return;
    }
    postaviUcitavanje(true);
    try {
      const bytes = await procitajDatoteku(datoteka);
      if (redniBroj === zahtev.current) await prikazi({ name: datoteka.name, bytes }, redniBroj);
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
    if (!pregled?.tekst) return;
    const redniBroj = zahtev.current;
    try {
      await navigator.clipboard.writeText(pregled.tekst);
      if (redniBroj === zahtev.current) postaviPoruku('Tekst je kopiran.');
    } catch {
      if (redniBroj === zahtev.current) postaviPoruku('Kopiranje nije dostupno. Možeš označiti tekst i kopirati ga ručno.');
    }
  }

  return <section className="beleznica" aria-labelledby="beleznica-naslov">
    <header className="beleznica-naslov">
      <h1 id="beleznica-naslov">Beležnica</h1>
      <p>Otvori beleške o treningu direktno na ovom uređaju. Datoteka ostaje u tvom pregledaču.</p>
    </header>
    <div className="beleznica-datoteke">
      <label className="beleznica-otvori" onDragOver={dogadjaj => dogadjaj.preventDefault()} onDrop={dogadjaj => {
        dogadjaj.preventDefault();
        void otvori(dogadjaj.dataTransfer.files[0]);
      }}>
        <FolderOpen size={24} aria-hidden="true" />
        <span>Otvori dokument</span>
        <input type="file" aria-label="Otvori dokument" accept=".docx,.md,.markdown" onChange={dogadjaj => {
          void otvori(dogadjaj.currentTarget.files?.[0]);
          dogadjaj.currentTarget.value = '';
        }} />
        <small>Izaberi ili prevuci Markdown ili DOCX datoteku.</small>
      </label>
      <div className="beleznica-memorija">
        {zapamcen ? <>
          <p>Zapamćen dokument · {zapamcen.name}</p>
          {pregled?.dokument !== zapamcen && <button className="dugme-sporedno" type="button" onClick={() => {
            const redniBroj = ++zahtev.current;
            postaviPregled(undefined);
            postaviPoruku('');
            postaviGresku('');
            postaviUcitavanje(true);
            void prikazi(zapamcen, redniBroj);
          }}>Otvori zapamćeni dokument</button>}
          <button className="dugme-sporedno" type="button" disabled={cuvanje} onClick={() => void zapamti(null)}>Ukloni zapamćeni dokument</button>
        </> : <p>Možeš zapamtiti jedan dokument za sledeću posetu.</p>}
        {greskaCuvanja && <p className="beleznica-greska" role="alert">{greskaCuvanja}</p>}
      </div>
    </div>
    <section className="beleznica-pregled" aria-label="Pregled dokumenta" aria-busy={ucitavanje}>
      {greska && <p className="beleznica-greska" role="alert">{greska}</p>}
      {ucitavanje && <p role="status">Učitavam dokument…</p>}
      {!pregled && !greska && !ucitavanje && <div className="beleznica-prazno">
        <BookOpen size={28} aria-hidden="true" />
        <p>Sadržaj dokumenta pojaviće se ovde.</p>
      </div>}
      {pregled && <article>
        <div className="beleznica-traka">
          <h2>{pregled.dokument.name}</h2>
          {pregled.dokument !== zapamcen && <button className="dugme" type="button" disabled={cuvanje} onClick={() => void zapamti(pregled.dokument)}>
            {zapamcen ? 'Zameni zapamćeni dokument' : 'Zapamti dokument na uređaju'}
          </button>}
          <button className="dugme-sporedno" type="button" disabled={!pregled.tekst} onClick={() => void kopiraj()}>
            <Copy size={17} aria-hidden="true" /> Kopiraj tekst
          </button>
        </div>
        <p className="beleznica-poruka" role="status">{poruka}</p>
        {pregled.format === 'md' ? <div className="beleznica-markdown">
          <Markdown remarkPlugins={[remarkGfm]} components={{
            img: ({ alt }) => alt ? <span>{alt}</span> : null,
            input: ({ node: _node, ...props }) => <input {...props} aria-label={props.checked ? 'Završeno' : 'Nije završeno'} />,
          }}>{pregled.tekst}</Markdown>
        </div> : <div className="beleznica-tekst">{pregled.tekst}</div>}
      </article>}
    </section>
  </section>;
}
