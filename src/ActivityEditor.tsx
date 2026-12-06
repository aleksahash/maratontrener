import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Plan, Training } from '../shared/contracts.js';
import { formatDate, today } from '../shared/logic.js';
import { api, km, message, planUrl } from './api.js';
import { Dialog } from './Dialog.js';

export type Editor = 'name' | 'extra' | Training;

export function ActivityEditor({ plan, editor, close, saved }: {
  plan: Plan; editor: Editor; close: () => void; saved: () => void;
}) {
  const item = typeof editor === 'object' ? editor : null;
  const rename = editor === 'name';
  const substitute = Boolean(item?.plan_km && !item.tip.startsWith('Dugo'));
  const [option, setOption] = useState(substitute ? item!.opcija : 'trcanje');
  const [distance, setDistance] = useState(String(item?.stvarno_km ?? ''));
  const [minutes, setMinutes] = useState(String(item?.stvarno_min ?? ''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const base = planUrl(plan.id) + '/treninzi';
  const url = item ? base + '/' + item.id : base;

  async function change(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action();
      saved();
    } catch (failure) {
      setError(message(failure));
      setBusy(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void change(() => rename ? api(planUrl(plan.id), 'PATCH', { ime: data.get('ime') })
      : api(url, item ? 'PATCH' : 'POST', { opcija: option, stvarno_km: distance, stvarno_min: minutes, zavrsen: true }));
  }
  function clear() {
    if (confirm('Obrisati evidentiranu aktivnost?')) void change(() => api(url + '?zapis=1', 'DELETE'));
  }
  return <Dialog id="editor" label="editor-title" close={() => { if (!busy) close(); }}>
    <form id="editor-form" className="course-editor" onSubmit={submit} noValidate aria-busy={busy}>
      <header><h2 id="editor-title">{rename ? 'Uredi plan' : item?.tip ?? 'Današnja dodatna aktivnost'}</h2>
        {!rename && <p><time dateTime={item?.datum ?? today()}>{formatDate(item?.datum ?? today())}</time>
          {!!item?.plan_km && <> · Planirano {km(item.plan_km)} km / {item.trajanje} min</>}</p>}
      </header>
      {rename ? <label>Ime ili nadimak<input name="ime" defaultValue={plan.ime} maxLength={60} /></label> : <>
        {substitute && <>
          <label>Vrsta aktivnosti<select value={option} onChange={event => setOption(event.target.value === 'cucnjevi' ? 'cucnjevi' : 'trcanje')}>
            <option value="trcanje">Trčanje</option><option value="cucnjevi">Čučnjevi umesto laganog treninga</option>
          </select></label>
          <p className="small">Čučnjevi se beleže kao zasebna aktivnost sa 0 pređenih kilometara.</p>
        </>}
        <div className="field-grid">
          <label hidden={option === 'cucnjevi'}>Pređena kilometraža (km)<input name="stvarno_km" type="number" step="any" min="0" max="150" value={distance} onChange={event => setDistance(event.target.value)} /></label>
          <label>Trajanje (min)<input name="stvarno_min" type="number" step="any" min="0" max="1440" value={minutes} onChange={event => setMinutes(event.target.value)} /></label>
        </div>
        {!!item?.plan_km && item.trajanje > 0 && option === 'trcanje' && <button type="button" className="button secondary" onClick={() => {
          setDistance(String(item.plan_km));
          setMinutes(String(item.trajanje));
        }}>Prepiši vrednosti iz plana</button>}
      </>}
      {error && <p className="errors" role="alert">{error}</p>}
      <div className="actions">
        <button className="button" disabled={busy}>{rename ? 'Sačuvaj' : 'Sačuvaj aktivnost'}</button>
        <button type="button" className="button secondary" disabled={busy} onClick={close}>Otkaži</button>
        {Boolean(item?.zavrsen) && <button type="button" className="button secondary danger" disabled={busy} onClick={clear}>Obriši zapis</button>}
      </div>
    </form>
  </Dialog>;
}
