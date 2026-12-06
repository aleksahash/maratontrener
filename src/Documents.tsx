import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask } from 'pdfjs-dist';
import './documents.css';

type LocalDocument = { name: string; bytes: ArrayBuffer };
type Preview = { kind: 'md' | 'docx'; text: string } | { kind: 'pdf'; pdf: PDFDocumentProxy };

export async function storedDocument(change?: LocalDocument | null): Promise<LocalDocument | undefined> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('maraton-trener-dokumenti', 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore('dokumenti');
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const tx = db.transaction('dokumenti', change === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore('dokumenti');
      const request = change === undefined ? store.get('poslednji')
        : change === null ? store.delete('poslednji') : store.put(change, 'poslednji');
      tx.oncomplete = () => { db.close(); resolve(change === undefined ? request.result : undefined); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

function CopyText({ text }: { text: string }) {
  const [status, setStatus] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Kopirano');
    } catch { setStatus('Kopiranje nije dostupno u ovom pregledaču.'); }
  }
  return <div className="copy-control"><button type="button" className="button secondary" disabled={!text} onClick={() => void copy()}>{status === 'Kopirano' ? <Check size={17} /> : <Copy size={17} />} Kopiraj tekst</button><span role="status">{status}</span></div>;
}

function PdfPage({ pdf }: { pdf: PDFDocumentProxy }) {
  const [pageNumber, setPageNumber] = useState(1);
  const [pageText, setPageText] = useState('');
  const [error, setError] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    let task: RenderTask | undefined;
    setError(false);
    setPageText('');
    async function draw() {
      const page = await pdf.getPage(pageNumber);
      if (!active || !canvas.current) return;
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(2, 2000 / Math.max(base.width, base.height)) });
      canvas.current.width = Math.ceil(viewport.width);
      canvas.current.height = Math.ceil(viewport.height);
      task = page.render({ canvas: canvas.current, viewport });
      await task.promise;
      if (!active) return;
      const content = await page.getTextContent();
      if (active) setPageText(content.items.map(item => 'str' in item ? item.str : '').join(' '));
    }
    draw().catch(() => { if (active) setError(true); });
    return () => { active = false; task?.cancel(); };
  }, [pdf, pageNumber]);
  return <>
    <div className="document-actions">
      <button className="button secondary" disabled={pageNumber === 1} onClick={() => setPageNumber(n => n - 1)}>Prethodna</button>
      <span aria-live="polite">Strana {pageNumber} od {pdf.numPages}</span>
      <button className="button secondary" disabled={pageNumber === pdf.numPages} onClick={() => setPageNumber(n => n + 1)}>Sledeća</button>
    </div>
    {pageText && <CopyText text={pageText} />}
    {error && <p role="alert">Ova PDF stranica ne može da se prikaže.</p>}
    <canvas ref={canvas} hidden={error} role="img" aria-label={pageText || `PDF stranica ${pageNumber}`} />
  </>;
}

export default function Documents() {
  const [current, setCurrent] = useState<LocalDocument>();
  const [saved, setSaved] = useState<LocalDocument>();
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [preview, setPreview] = useState<Preview>();
  const [error, setError] = useState('');
  const [storageError, setStorageError] = useState('');
  const reader = useRef<FileReader | null>(null);
  const selected = useRef(false);

  useEffect(() => {
    let active = true;
    storedDocument().then(doc => {
      if (!active || !doc) return;
      setSaved(doc);
      if (!selected.current) setCurrent(doc);
    }).catch(() => { if (active) setStorageError('Lokalna memorija nije dostupna.'); });
    return () => { active = false; reader.current?.abort(); };
  }, []);

  useEffect(() => {
    if (!current) return;
    let active = true;
    let task: PDFDocumentLoadingTask | undefined;
    async function open(doc: LocalDocument): Promise<Preview | undefined> {
      const extension = doc.name.split('.').pop()?.toLowerCase();
      if (extension === 'md' || extension === 'markdown') return { kind: 'md', text: new TextDecoder().decode(doc.bytes) };
      if (extension === 'docx') {
        const { default: mammoth } = await import('mammoth/mammoth.browser.min.js');
        const result = await mammoth.extractRawText({ arrayBuffer: doc.bytes });
        return { kind: 'docx', text: result.value };
      }
      const pdfjs = await import('pdfjs-dist');
      if (!active) return;
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      task = pdfjs.getDocument({ data: doc.bytes.slice(0), useWorkerFetch: false, disableWorkerRendering: true });
      return { kind: 'pdf', pdf: await task.promise };
    }
    open(current).then(result => { if (active) setPreview(result); })
      .catch(() => { if (active) setError('Dokument ne može da se pročita. Proveri da li je ispravan i otključan.'); });
    return () => { active = false; void task?.destroy().catch(() => {}); };
  }, [current]);

  function choose(file?: File) {
    if (!file) return;
    selected.current = true;
    reader.current?.abort();
    setCurrent(undefined);
    setPreview(undefined);
    setError('');
    setReading(false);
    if (!/\.(md|markdown|docx|pdf)$/i.test(file.name)) {
      setError('Izaberi Markdown, DOCX ili PDF dokument.');
      return;
    }
    setReading(true);
    const loading = new FileReader();
    reader.current = loading;
    loading.onload = () => { setCurrent({ name: file.name, bytes: loading.result as ArrayBuffer }); setReading(false); };
    loading.onerror = () => { setError('Datoteka ne može da se otvori.'); setReading(false); };
    loading.readAsArrayBuffer(file);
  }

  async function remember(doc: LocalDocument | null) {
    setBusy(true);
    setStorageError('');
    try { await storedDocument(doc); setSaved(doc ?? undefined); }
    catch { setStorageError('Promena nije sačuvana u lokalnoj memoriji.'); }
    finally { setBusy(false); }
  }

  return <section className="panel documents" aria-labelledby="documents-title">
    <h1 id="documents-title">Dokumenti za trening</h1>
    <p>Otvori Markdown, DOCX ili PDF na ovom uređaju. Dokument ostaje u tvom pregledaču.</p>
    <label>Otvori dokument <input type="file" accept=".md,.markdown,.docx,.pdf" onChange={e => {
      choose(e.target.files?.[0]);
      e.target.value = '';
    }} /></label>
    {error && <p role="alert">{error}</p>}
    {(reading || (current && !preview && !error)) && <p role="status">Učitavanje dokumenta…</p>}
    {preview && current && <article aria-label="Pregled dokumenta">
      <h2>{current.name}</h2>
      {preview.kind !== 'pdf' && <div className="document-meta"><span>{preview.text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0} reči</span><CopyText text={preview.text} /></div>}
      {preview.kind === 'pdf' ? <PdfPage pdf={preview.pdf} />
        : preview.kind === 'md' ? <div className="document-markdown"><Markdown remarkPlugins={[remarkGfm]} components={{
          img: ({ alt }) => <span>{alt}</span>,
          input: props => <input {...props} aria-label={props.checked ? 'Završeno' : 'Nije završeno'} />,
        }}>{preview.text}</Markdown></div> : <div className="document-text">{preview.text}</div>}
    </article>}
    {preview && current && saved !== current && <button className="button secondary" disabled={busy} onClick={() => remember(current)}>Zapamti dokument na uređaju</button>}
    {saved && <div className="document-actions"><span>Zapamćen dokument · {saved.name}</span>
      <button className="button secondary" disabled={busy} onClick={() => remember(null)}>Ukloni zapamćeni dokument</button></div>}
    {storageError && <p role="alert">{storageError}</p>}
  </section>;
}
