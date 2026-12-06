import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { CalendarDays } from 'lucide-react';
import { DAYS, LEVELS, RACES, daysBetween, today, validDate, validatePlan } from '../shared/logic.js';
import { ApiError, api, message, planLink } from './api.js';

const orderedDays = [1, 2, 3, 4, 5, 6, 0];

export function NewPlan({ openAccount }: { openAccount: () => void }) {
  const [date, setDate] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const errorBox = useRef<HTMLDivElement>(null);
  const days = validDate(date) ? daysBetween(today(), date) : 0;
  useEffect(() => { errorBox.current?.focus(); }, [errors]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const data = { ...Object.fromEntries(fields), dani: fields.getAll('dan').map(Number) };
    const result = validatePlan({ ...data, ime: 'Korisnik' });
    setErrors(result.errors);
    if (!result.value) return;
    setPending(true);
    try {
      const { id } = await api<{ id: number }>('/api/planovi', 'POST', data);
      location.assign(planLink(id));
    } catch (error) {
      setErrors(error instanceof ApiError && error.errors ? error.errors : { server: message(error) });
      if (error instanceof ApiError && error.status === 401) openAccount();
      setPending(false);
    }
  }

  return <div className="workspace setup">
    <section className="heading"><h1>Novi plan</h1><p>Unesi datum i distancu trke, pa izaberi dane koji ti odgovaraju za trening.</p>
      <output className="setup-countdown" aria-live="polite">{days > 0 && <><CalendarDays size={19} aria-hidden="true" /> Do trke ima {days} dana ({(days / 7).toLocaleString('sr-Latn-RS', { maximumFractionDigits: 1 })} nedelja).</>}</output>
    </section>
    <form className="panel form" noValidate onSubmit={submit} aria-busy={pending}>
      <fieldset><legend>Trka</legend><div className="field-grid">
        <label>Datum trke<input type="date" name="datum_trke" value={date} onChange={event => setDate(event.target.value)} aria-invalid={Boolean(errors.datum_trke)} /></label>
        <label>Distanca trke<select name="distanca" aria-invalid={Boolean(errors.distanca)}><option value="">Izaberi distancu</option>
          {Object.entries(RACES).map(([value, race]) => <option key={value} value={value}>{race.label}</option>)}
        </select></label>
      </div></fieldset>
      <fieldset><legend>Trenutna forma</legend><div className="field-grid">
        <label>Trenutni nivo<select name="nivo" aria-invalid={Boolean(errors.nivo)}><option value="">Izaberi nivo</option>
          {Object.entries(LEVELS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select></label>
        <label>Trenutni tempo (min/km)<input type="number" name="tempo" step="0.1" placeholder="npr. 7,5" aria-invalid={Boolean(errors.tempo)} /></label>
        <label>Koliko kilometara možeš da pretrčiš odjednom?<input type="number" name="km_odjednom" step="0.1" placeholder="npr. 8" aria-invalid={Boolean(errors.km_odjednom)} /></label>
      </div></fieldset>
      <fieldset><legend>Raspored</legend>
        <p id="days-label">Dani kada možeš da treniraš</p>
        <div className="chips" role="group" aria-labelledby="days-label">
          {orderedDays.map(day => <label key={day}><input type="checkbox" name="dan" value={day} />{DAYS[day]}</label>)}
        </div>
        <label>Dan za duže trčanje<select name="dugi_dan" aria-invalid={Boolean(errors.dugi_dan)}>
          <option value="">Automatski · prednost vikendu</option>
          {orderedDays.map(day => <option key={day} value={day}>{DAYS[day]}</option>)}
        </select></label>
      </fieldset>
      <p className="notice">Pre početka priprema posavetuj se sa lekarom zbog svog zdravlja i dobrobiti. Ako si maloletan, proveri i starosne uslove trke.</p>
      {Object.keys(errors).length > 0 && <div className="errors" role="alert" tabIndex={-1} ref={errorBox}>
        <ul>{Object.entries(errors).map(([key, value]) => <li key={key}>{value}</li>)}</ul>
      </div>}
      <button className="button" disabled={pending}>{pending ? 'Priprema plana…' : 'Napravi plan'}</button>
    </form>
  </div>;
}
