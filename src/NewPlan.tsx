import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { addDays, DAYS, LEVELS, RACES, daysBetween, formatDate, today, validDate, validatePlan } from '../shared/logic.js';
import { ApiError, api, message, planLink } from './api.js';
import './training.css';

const orderedDays = [1, 2, 3, 4, 5, 6, 0];

export function NewPlan({ openAccount }: { openAccount: () => void }) {
  const [raceId, setRaceId] = useState(() => {
    const selected = Number(new URLSearchParams(location.search).get('trka'));
    return Object.hasOwn(RACES, selected) ? String(selected) : '';
  });
  const [date, setDate] = useState('');
  const [level, setLevel] = useState('');
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [longDay, setLongDay] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const errorBox = useRef<HTMLDivElement>(null);
  const current = today();
  const days = validDate(date) ? daysBetween(current, date) : 0;
  const race = RACES[Number(raceId)];
  const minimumWeeks = race?.weeks[Object.keys(LEVELS).indexOf(level)];
  const preferredLongDay = longDay === '' ? [6, 0, ...orderedDays].find(day => selectedDays.includes(day)) : Number(longDay);
  useEffect(() => { errorBox.current?.focus(); }, [errors]);

  function toggleDay(day: number) {
    if (selectedDays.includes(day)) {
      setSelectedDays(selectedDays.filter(item => item !== day));
      if (String(day) === longDay) setLongDay('');
    } else {
      setSelectedDays([...selectedDays, day]);
    }
  }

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

  return <div className="course-workspace">
    <header className="course-top">
      <div><h1>Novi plan</h1><p>Unesi cilj i prilagodi raspored danima kada možeš da trčiš.</p></div>
    </header>
    <div className="course-setup-layout">
      <form className="course-paper course-setup-form" noValidate onSubmit={submit} aria-busy={pending}>
        <fieldset><legend>Trka</legend><div className="field-grid">
          <label>Datum trke<input type="date" name="datum_trke" min={addDays(current, 1)} max={addDays(current, 365)} value={date}
            onChange={event => setDate(event.target.value)} aria-invalid={Boolean(errors.datum_trke)} /></label>
          <label>Distanca trke<select name="distanca" value={raceId} onChange={event => setRaceId(event.target.value)} aria-invalid={Boolean(errors.distanca)}>
            <option value="">Izaberi distancu</option>
            {Object.entries(RACES).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
          </select></label>
        </div></fieldset>
        <fieldset><legend>Trenutna forma</legend><div className="field-grid">
          <label>Trenutni nivo<select name="nivo" value={level} onChange={event => setLevel(event.target.value)} aria-invalid={Boolean(errors.nivo)}><option value="">Izaberi nivo</option>
            {Object.entries(LEVELS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select></label>
          <label>Trenutni tempo (min/km)<input type="number" name="tempo" min="2" max="30" step="0.1" placeholder="npr. 7,5" aria-invalid={Boolean(errors.tempo)} /></label>
          <label className="setup-full-field">Koliko kilometara možeš da pretrčiš odjednom?<input type="number" name="km_odjednom" min="0" max="100" step="0.1"
            placeholder="npr. 8" aria-invalid={Boolean(errors.km_odjednom)} /></label>
        </div></fieldset>
        <fieldset><legend>Raspored</legend>
          <p id="days-label">Dani kada možeš da treniraš</p>
          <div className="course-day-picker" role="group" aria-labelledby="days-label">
            {orderedDays.map(day => <label key={day}><input type="checkbox" name="dan" value={day} checked={selectedDays.includes(day)}
              onChange={() => toggleDay(day)} />{DAYS[day]}</label>)}
          </div>
          <label>Dan za duže trčanje<select name="dugi_dan" value={longDay} onChange={event => setLongDay(event.target.value)} aria-invalid={Boolean(errors.dugi_dan)}>
            <option value="">Automatski · prednost vikendu</option>
            {orderedDays.filter(day => selectedDays.includes(day)).map(day => <option key={day} value={day}>{DAYS[day]}</option>)}
          </select></label>
        </fieldset>
        <div className="setup-submit">
          <p>Pre početka priprema posavetuj se sa lekarom. Ako si maloletan, proveri starosne uslove trke.</p>
          {Object.keys(errors).length > 0 && <div className="errors" role="alert" tabIndex={-1} ref={errorBox}>
            <ul>{Object.entries(errors).map(([key, value]) => <li key={key}>{value}</li>)}</ul>
          </div>}
          <button className="button" disabled={pending}>{pending ? 'Priprema plana…' : 'Napravi plan'} <ArrowRight size={18} aria-hidden="true" /></button>
        </div>
      </form>
      <aside className="course-setup-summary" aria-labelledby="setup-summary">
        <CalendarDays size={23} aria-hidden="true" />
        <h2 id="setup-summary">Tvoj raspored</h2>
        <dl aria-live="polite">
          <div><dt>Trka</dt><dd>{race?.label ?? 'Izaberi distancu'}{days > 0 && <><br /><time dateTime={date}>{formatDate(date)}</time> · za {days} dana</>}</dd></div>
          <div><dt>Dani treninga</dt><dd>{selectedDays.length} od 7</dd></div>
          <div><dt>Dugo trčanje</dt><dd>{preferredLongDay === undefined ? 'Izaberi dane' : DAYS[preferredLongDay]}</dd></div>
        </dl>
        <p>Za ovu distancu izaberi {race?.days ?? 3}–5 dana nedeljno.</p>
        {minimumWeeks !== undefined && <p>{days > 0 && days < minimumWeeks * 7
          ? 'Izaberi kasniji datum ili kraću distancu. ' : ''}
          Za izabrani nivo potrebno je najmanje {minimumWeeks} nedelja pripreme.</p>}
      </aside>
    </div>
  </div>;
}
