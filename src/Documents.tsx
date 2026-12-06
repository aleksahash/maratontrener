import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';
import './documents.css';

type LocalDocument = { name: string; bytes: ArrayBuffer };
type Preview = { kind: 'md' | 'docx'; text: string };
const supported = /\.(md|markdown|docx)$/i;

export async function storedDocument(change?: LocalDocument | null): Promise<LocalDocument | undefined> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('maraton-trener-dokumenti', 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore('dokumenti');
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const tx = db.transaction('dokumenti', 'readwrite');
      const store = tx.objectStore('dokumenti');
      const request = change === undefined ? store.get('poslednji')
        : change === null ? store.delete('poslednji') : store.put(change, 'poslednji');
      let saved: LocalDocument | undefined;
      if (change === undefined) request.onsuccess = () => {
        const doc: LocalDocument | undefined = request.result;
        if (doc && supported.test(doc.name)) saved = doc;
        else if (doc) store.delete('poslednji');
      };
      tx.oncomplete = () => { db.close(); resolve(saved); };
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
    async function open(doc: LocalDocument): Promise<Preview> {
      if (!/\.docx$/i.test(doc.name)) return { kind: 'md', text: new TextDecoder().decode(doc.bytes) };
      const { default: mammoth } = await import('mammoth/mammoth.browser.min.js');
      const result = await mammoth.extractRawText({ arrayBuffer: doc.bytes });
      return { kind: 'docx', text: result.value };
    }
    open(current).then(result => { if (active) setPreview(result); })
      .catch(() => { if (active) setError('Dokument ne može da se pročita. Proveri da li je ispravan i otključan.'); });
    return () => { active = false; };
  }, [current]);

  function choose(file?: File) {
    if (!file) return;
    selected.current = true;
    reader.current?.abort();
    setCurrent(undefined);
    setPreview(undefined);
    setError('');
    setReading(false);
    if (!supported.test(file.name)) {
      setError('Izaberi Markdown ili DOCX dokument.');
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

  const pendingPreview = reading || (current && !preview && !error);
  return <>
    <section className="heading"><h1>Dokumenti za trening</h1>
      <p>Otvori Markdown ili DOCX na ovom uređaju. Dokument ostaje u tvom pregledaču.</p>
    </section>
    <div className="documents">
      <section className="panel document-controls" aria-label="Datoteka">
        <label>Otvori dokument <input type="file" accept=".md,.markdown,.docx" onChange={event => {
          choose(event.target.files?.[0]);
          event.target.value = '';
        }} /></label>
        {preview && current && saved !== current && <button className="button secondary" disabled={busy} onClick={() => remember(current)}>Zapamti dokument na uređaju</button>}
        {saved && <div className="document-actions"><span>Zapamćen dokument · {saved.name}</span>
          <button className="button secondary" disabled={busy} onClick={() => remember(null)}>Ukloni zapamćeni dokument</button></div>}
        {storageError && <p className="errors" role="alert">{storageError}</p>}
      </section>
      <section className="panel document-reader" aria-label="Pregled dokumenta">
        {error && <p className="errors" role="alert">{error}</p>}
        {pendingPreview && <p role="status">Učitavanje dokumenta…</p>}
        {!current && !pendingPreview && !error && <p>Izaberi datoteku da se njen sadržaj prikaže ovde.</p>}
        {preview && current && <article>
          <h2>{current.name}</h2>
          <div className="document-meta"><span>{preview.text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0} reči</span><CopyText text={preview.text} /></div>
          {preview.kind === 'md' ? <div className="document-markdown"><Markdown remarkPlugins={[remarkGfm]} components={{
              img: ({ alt }) => <span>{alt}</span>,
              input: props => <input {...props} aria-label={props.checked ? 'Završeno' : 'Nije završeno'} />,
            }}>{preview.text}</Markdown></div> : <div className="document-text">{preview.text}</div>}
        </article>}
      </section>
    </div>
  </>;
}
