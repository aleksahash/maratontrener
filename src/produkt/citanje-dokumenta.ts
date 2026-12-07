import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import type { LokalniDokument } from './dokument-skladiste.js';

export type Pregled =
  | { dokument: LokalniDokument; format: 'md' | 'docx'; tekst: string }
  | {
      dokument: LokalniDokument;
      format: 'pdf';
      pdf: PDFDocumentProxy;
      zadatak: PDFDocumentLoadingTask;
    };
export async function sadrzaj(dokument: LokalniDokument): Promise<Pregled> {
  if (/\.pdf$/i.test(dokument.name)) {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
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
    return {
      dokument,
      format: 'md',
      tekst: new TextDecoder().decode(dokument.bytes),
    };
  }
  const { default: mammoth } = await import('mammoth/mammoth.browser.min.js');
  const rezultat = await mammoth.extractRawText({
    arrayBuffer: dokument.bytes,
  });
  return { dokument, format: 'docx', tekst: rezultat.value };
}
