import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy } from 'lucide-react';
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  RenderTask,
} from 'pdfjs-dist';
export function PdfStrana({
  pdf,
  zadatak,
}: {
  pdf: PDFDocumentProxy;
  zadatak: PDFDocumentLoadingTask;
}) {
  const [strana, postaviStranu] = useState(1);
  const [tekst, postaviTekst] = useState('');
  const [greska, postaviGresku] = useState('');
  const [poruka, postaviPoruku] = useState('');
  const platno = useRef<HTMLCanvasElement>(null);

  useEffect(
    () => () => {
      void zadatak.destroy();
    },
    [zadatak],
  );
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
      const prikaz = stranica.getViewport({
        scale: Math.min(2, 1800 / Math.max(osnovni.width, osnovni.height)),
      });
      platno.current.width = Math.ceil(prikaz.width);
      platno.current.height = Math.ceil(prikaz.height);
      crtanje = stranica.render({ canvas: platno.current, viewport: prikaz });
      await crtanje.promise;
      const sadrzajStrane = await stranica.getTextContent();
      if (aktivno)
        postaviTekst(
          sadrzajStrane.items
            .map((stavka) => ('str' in stavka ? stavka.str : ''))
            .join(' '),
        );
    }
    void nacrtaj().catch(() => {
      if (aktivno) postaviGresku('Ova PDF strana ne može da se prikaže.');
    });
    return () => {
      aktivno = false;
      crtanje?.cancel();
    };
  }, [pdf, strana]);

  async function kopiraj() {
    try {
      await navigator.clipboard.writeText(tekst);
      postaviPoruku('Tekst strane je kopiran.');
    } catch {
      postaviPoruku(
        'Kopiranje nije dostupno. Možeš označiti tekst i kopirati ga ručno.',
      );
    }
  }

  return (
    <div className="beleznica-pdf">
      <div className="beleznica-pdf-komande">
        <button
          className="dugme-sporedno"
          type="button"
          disabled={strana === 1}
          onClick={() => postaviStranu((broj) => broj - 1)}
          aria-label="Prethodna strana"
        >
          <ChevronLeft size={18} /> Prethodna
        </button>
        <span aria-live="polite">
          Strana {strana} od {pdf.numPages}
        </span>
        <button
          className="dugme-sporedno"
          type="button"
          disabled={strana === pdf.numPages}
          onClick={() => postaviStranu((broj) => broj + 1)}
          aria-label="Sledeća strana"
        >
          Sledeća <ChevronRight size={18} />
        </button>
      </div>
      {greska && (
        <p className="beleznica-greska" role="alert">
          {greska}
        </p>
      )}
      <canvas
        ref={platno}
        role="img"
        aria-label={`PDF strana ${strana}`}
        hidden={Boolean(greska)}
      />
      {tekst && (
        <div className="beleznica-pdf-tekst">
          <button
            className="dugme-sporedno"
            type="button"
            onClick={() => void kopiraj()}
          >
            <Copy size={17} aria-hidden="true" /> Kopiraj tekst strane
          </button>
          <details>
            <summary>Pročitaj tekst strane</summary>
            <p>{tekst}</p>
          </details>
        </div>
      )}
      {poruka && <p role="status">{poruka}</p>}
    </div>
  );
}
