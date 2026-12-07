import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Flag } from 'lucide-react';
import { ApiError, api, message, planLink } from '../api.js';
import { addDays, DAYS, daysBetween, LEVELS, RACES, today, validDate, validatePlan } from '../../shared/logic.js';
import { formatTime } from '../../shared/pace.js';
import './raspored.css';

const dani = [1, 2, 3, 4, 5, 6, 0];

export function NoviPlan() {
  const [distanca, postaviDistancu] = useState(new URLSearchParams(location.search).get('trka') ?? '');
  const [datum, postaviDatum] = useState('');
  const [nivo, postaviNivo] = useState('');
  const [tempo, postaviTempo] = useState('');
  const [termini, postaviTermine] = useState<number[]>([]);
  const [dugo, postaviDugo] = useState('');
  const [greske, postaviGreske] = useState<Record<string, string>>({});
  const [slanje, postaviSlanje] = useState(false);
  const [prijava, postaviPrijavu] = useState(false);
  const prijavaGreske = useRef<HTMLDivElement>(null);
  const danas = today();
  const trka = RACES[Number(distanca)];
  const nedelje = validDate(datum) ? Math.max(0, Math.floor(daysBetween(danas, datum) / 7)) : null;
  const minimum = trka?.weeks[Object.keys(LEVELS).indexOf(nivo)];
  const minuti = Number(tempo);
  const procena = trka && minuti >= 2 && minuti <= 30 ? formatTime(minuti * Number(distanca) * 60) : '—';

  function izaberiDan(dan: number) {
    postaviTermine(termini.includes(dan) ? termini.filter(termin => termin !== dan) : [...termini, dan]);
    if (dugo === String(dan)) postaviDugo('');
  }

  async function napravi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const forma = new FormData(event.currentTarget);
    const podaci = { ...Object.fromEntries(forma), dani: termini };
    const provera = validatePlan({ ...podaci, ime: 'Trkač' });
    postaviGreske(provera.errors);
    if (!provera.value) {
      requestAnimationFrame(() => prijavaGreske.current?.focus());
      return;
    }
    postaviSlanje(true);
    postaviPrijavu(false);
    try {
      const { id } = await api<{ id: number }>('/api/planovi', 'POST', podaci);
      location.assign(planLink(id));
    } catch (error) {
      postaviGreske(error instanceof ApiError && error.errors ? error.errors : { server: message(error) });
      postaviPrijavu(error instanceof ApiError && error.status === 401);
      postaviSlanje(false);
      requestAnimationFrame(() => prijavaGreske.current?.focus());
    }
  }

  return <section className="mt-rad mt-novi">
    <header className="mt-rad-naslov"><h1>Novi plan treninga</h1><p>Izaberi trku i dane kada možeš da treniraš.</p></header>
    <div className="mt-rad-podela">
      <form className="mt-rad-forma" onSubmit={napravi} noValidate aria-busy={slanje}>
        <fieldset>
          <legend>Cilj trke</legend>
          <div className="mt-rad-polja">
            <label>Distanca trke<select name="distanca" value={distanca} onChange={event => postaviDistancu(event.target.value)} aria-invalid={Boolean(greske.distanca)}>
              <option value="">Izaberi distancu</option>
              {Object.entries(RACES).map(([vrednost, trka]) => <option key={vrednost} value={vrednost}>{trka.label}</option>)}
            </select></label>
            <label>Datum trke<input name="datum_trke" type="date" value={datum} min={addDays(danas, 1)} max={addDays(danas, 365)}
              aria-invalid={Boolean(greske.datum_trke)} onChange={event => postaviDatum(event.target.value)} /></label>
          </div>
        </fieldset>
        <fieldset>
          <legend>Trenutna forma</legend>
          <div className="mt-rad-polja">
            <label>Trenutni nivo<select name="nivo" value={nivo} onChange={event => postaviNivo(event.target.value)} aria-invalid={Boolean(greske.nivo)}>
              <option value="">Izaberi nivo</option>
              {Object.entries(LEVELS).map(([vrednost, ime]) => <option key={vrednost} value={vrednost}>{ime}</option>)}
            </select></label>
            <div><label>Trenutni tempo (min/km)<input name="tempo" type="number" step="any" min="2" max="30" placeholder="7,5"
              value={tempo} onChange={event => postaviTempo(event.target.value)} aria-describedby="tempo-pomoc"
              aria-invalid={Boolean(greske.tempo)} /></label><small id="tempo-pomoc">Polazna vrednost za procenu vremena na cilju.</small></div>
            <label>Koliko kilometara možeš da pretrčiš odjednom?<input name="km_odjednom" type="number" step="any" min="0" max="100" placeholder="8"
              aria-invalid={Boolean(greske.km_odjednom)} /></label>
          </div>
        </fieldset>
        <fieldset>
          <legend>Dani za trening</legend>
          <p>Označi {trka?.days ?? 3}–5 dana. Ostali dani služe za odmor.</p>
          <div className="mt-rad-dani">
            {dani.map(dan => <label key={dan}><input type="checkbox" name="dan" value={dan} checked={termini.includes(dan)}
              onChange={() => izaberiDan(dan)} />{DAYS[dan]}</label>)}
          </div>
          <label>Dan za duže trčanje<select name="dugi_dan" value={dugo} onChange={event => postaviDugo(event.target.value)} aria-invalid={Boolean(greske.dugi_dan)}>
            <option value="">Automatski, uz prednost vikendu</option>
            {dani.filter(dan => termini.includes(dan)).map(dan => <option key={dan} value={dan}>{DAYS[dan]}</option>)}
          </select></label>
        </fieldset>
        {Object.keys(greske).length > 0 && <div className="mt-rad-greska" role="alert" tabIndex={-1} ref={prijavaGreske}>
          <ul>{Object.values(greske).map(greska => <li key={greska}>{greska}</li>)}</ul>
          {prijava && <a href="/prijava">Otvori prijavu</a>}
        </div>}
        <button type="submit" className="dugme" disabled={slanje}>{slanje ? 'Pripremam plan…' : 'Napravi plan'} <ArrowRight size={18} aria-hidden="true" /></button>
      </form>
      <aside className="mt-rad-pregled" aria-labelledby="novi-rezime">
        <Flag size={24} aria-hidden="true" />
        <h2 id="novi-rezime">{trka?.label ?? 'Tvoja trka'}</h2>
        <dl>
          <div><dt>Nedelje pripreme</dt><dd>{nedelje ?? '—'}</dd></div>
          <div><dt>Treninzi nedeljno</dt><dd>{termini.length || '—'}</dd></div>
          <div><dt>Procenjeno vreme na cilju</dt><dd>{procena}</dd></div>
        </dl>
        {minimum !== undefined && <p>Za izabrani nivo potrebno je najmanje {minimum} nedelja pripreme.</p>}
      </aside>
    </div>
  </section>;
}
