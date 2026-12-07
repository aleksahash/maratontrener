import { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Copy, FolderOpen } from 'lucide-react';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import './beleznica.css';

type LokalniDokument = { name: string; bytes: ArrayBuffer };
type Pregled = { dokument: LokalniDokument; format: 'md' | 'docx'; tekst: string }
  | { dokument: LokalniDokument; format: 'pdf'; pdf: PDFDocumentProxy; zadatak: PDFDocumentLoadingTask };
const podrzan = /\.(md|markdown|docx|pdf)$/i;
const najvecaDatoteka = 20 * 1024 * 1024;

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
            && Object.prototype.toString.call(dokument.bytes) === '[object ArrayBuffer]'
            && dokument.bytes.byteLength > 0 && dokument.bytes.byteLength <= najvecaDatoteka) sacuvan = dokument;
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
  if (/\.pdf$/i.test(dokument.name)) {
    const pdfjs = await import('pdfjs-dist');
    const { default: radnik } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = radnik;
    const zadatak = pdfjs.getDocument({ data: dokument.bytes.slice(0) });
    try {
      const pdf = await zadatak.promise;
      return { dokument, format: 'pdf', pdf, zadatak };
    } catch (greska) {
      void zadatak.destroy();
      throw greska;
    }
  }
  if (!/\.docx$/i.test(dokument.name)) {
    return { dokument, format: 'md', tekst: new TextDecoder().decode(dokument.bytes) };
  }
  const { default: mammoth } = await import('mammoth/mammoth.browser.min.js');
  const rezultat = await mammoth.extractRawText({ arrayBuffer: dokument.bytes });
  return { dokument, format: 'docx', tekst: rezultat.value };
}

function PdfStrana({ pdf, zadatak }: { pdf: PDFDocumentProxy; zadatak: PDFDocumentLoadingTask }) {
  const [strana, postaviStranu] = useState(1);
  const [tekst, postaviTekst] = useState('');
  const [greska, postaviGresku] = useState('');
  const [poruka, postaviPoruku] = useState('');
  const platno = useRef<HTMLCanvasElement>(null);

  useEffect(() => () => { void zadatak.destroy(); }, [zadatak]);
  useEffect(() => {
    let aktivno = true;
    let crtanje: RenderTask | undefined;
    postaviTekst('');
    postaviGresku('');
    postaviPoruku('');
    async function nacrtaj() {
      const stranica = await pdf.getPage(strana);
      if (!aktivno || !platno.current) return;
      const osnovni = stranica.getViewport({ scale: 1 });
      const prikaz = stranica.getViewport({ scale: Math.min(2, 1800 / Math.max(osnovni.width, osnovni.height)) });
      platno.current.width = Math.ceil(prikaz.width);
      platno.current.height = Math.ceil(prikaz.height);
      crtanje = stranica.render({ canvas: platno.current, viewport: prikaz });
      await crtanje.promise;
      const sadrzajStrane = await stranica.getTextContent();
      if (aktivno) postaviTekst(sadrzajStrane.items.map(stavka => 'str' in stavka ? stavka.str : '').join(' '));
    }
    void nacrtaj().catch(() => { if (aktivno) postaviGresku('Ova PDF strana ne može da se prikaže.'); });
    return () => { aktivno = false; crtanje?.cancel(); };
  }, [pdf, strana]);

  async function kopiraj() {
    try {
      await navigator.clipboard.writeText(tekst);
      postaviPoruku('Tekst strane je kopiran.');
    } catch { postaviPoruku('Kopiranje nije dostupno. Možeš označiti tekst i kopirati ga ručno.'); }
  }

  return <div className="beleznica-pdf">
    <div className="beleznica-pdf-komande">
      <button className="dugme-sporedno" type="button" disabled={strana === 1} onClick={() => postaviStranu(broj => broj - 1)} aria-label="Prethodna strana"><ChevronLeft size={18} /> Prethodna</button>
      <span aria-live="polite">Strana {strana} od {pdf.numPages}</span>
      <button className="dugme-sporedno" type="button" disabled={strana === pdf.numPages} onClick={() => postaviStranu(broj => broj + 1)} aria-label="Sledeća strana">Sledeća <ChevronRight size={18} /></button>
    </div>
    {greska && <p className="beleznica-greska" role="alert">{greska}</p>}
    <canvas ref={platno} role="img" aria-label={`PDF strana ${strana}`} hidden={Boolean(greska)} />
    {tekst && <div className="beleznica-pdf-tekst">
      <button className="dugme-sporedno" type="button" onClick={() => void kopiraj()}><Copy size={17} aria-hidden="true" /> Kopiraj tekst strane</button>
      <details><summary>Pročitaj tekst strane</summary><p>{tekst}</p></details>
    </div>}
    {poruka && <p role="status">{poruka}</p>}
  </div>;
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
      else if (prosirenPregled.format === 'pdf') void prosirenPregled.zadatak.destroy();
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
      postaviGresku('Izaberi Markdown, DOCX ili PDF dokument.');
      return;
    }
    if (datoteka.size > najvecaDatoteka) {
      postaviUcitavanje(false);
      postaviGresku('Datoteka je prevelika. Najveća dozvoljena veličina je 20 MB.');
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
    if (!pregled || pregled.format === 'pdf' || !pregled.tekst) return;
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
        <input type="file" aria-label="Otvori dokument" accept=".docx,.md,.markdown,.pdf" onChange={dogadjaj => {
          void otvori(dogadjaj.currentTarget.files?.[0]);
          dogadjaj.currentTarget.value = '';
        }} />
        <small>Izaberi ili prevuci Markdown, DOCX ili PDF datoteku do 20 MB.</small>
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
          {pregled.format !== 'pdf' && <button className="dugme-sporedno" type="button" disabled={!pregled.tekst} onClick={() => void kopiraj()}>
            <Copy size={17} aria-hidden="true" /> Kopiraj tekst
          </button>}
        </div>
        <p className="beleznica-poruka" role="status">{poruka}</p>
        {pregled.format === 'pdf' ? <PdfStrana pdf={pregled.pdf} zadatak={pregled.zadatak} /> : pregled.format === 'md' ? <div className="beleznica-markdown">
          <Markdown remarkPlugins={[remarkGfm]} components={{
            img: ({ alt }) => alt ? <span>{alt}</span> : null,
            input: ({ node: _node, ...props }) => <input {...props} aria-label={props.checked ? 'Završeno' : 'Nije završeno'} />,
          }}>{pregled.tekst}</Markdown>
        </div> : <div className="beleznica-tekst">{pregled.tekst}</div>}
      </article>}
    </section>
  </section>;
}
