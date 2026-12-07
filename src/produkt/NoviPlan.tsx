import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { ApiError, api, message, planLink } from '../api.js';
import {
  addDays,
  DAYS,
  daysBetween,
  generatePlan,
  LEVELS,
  RACES,
  today,
  validDate,
  validatePlan,
} from '../../shared/logic.js';
import { formatTime } from '../../shared/pace.js';
import { PregledNovogPlana, RezimeNovogPlana } from './PregledNovogPlana.js';
import './raspored.css';
import './novi-plan.css';

const dani = [1, 2, 3, 4, 5, 6, 0];
const kratkiDani = ['Ned', 'Pon', 'Uto', 'Sre', 'Čet', 'Pet', 'Sub'];
const nivoi = Object.entries(LEVELS);
const koraci = [
  {
    naziv: 'Cilj',
    naslov: 'Izaberi cilj trke',
    polja: ['distanca', 'datum_trke'],
  },
  {
    naziv: 'Forma',
    naslov: 'Trenutna forma',
    polja: ['nivo', 'tempo', 'km_odjednom', 'datum_trke'],
  },
  { naziv: 'Raspored', naslov: 'Dani za trening', polja: ['dani', 'dugi_dan'] },
  { naziv: 'Pregled', naslov: 'Proveri svoj plan', polja: [] },
];

export function NoviPlan() {
  const [korak, postaviKorak] = useState(0);
  const [distanca, postaviDistancu] = useState(() => {
    const vrednost = Number(new URLSearchParams(location.search).get('trka'));
    return RACES[vrednost] ? String(vrednost) : '';
  });
  const [datum, postaviDatum] = useState('');
  const [nivo, postaviNivo] = useState('');
  const [tempo, postaviTempo] = useState('');
  const [kilometri, postaviKilometre] = useState('');
  const [termini, postaviTermine] = useState<number[]>([]);
  const [dugo, postaviDugo] = useState('');
  const [greske, postaviGreske] = useState<Record<string, string>>({});
  const [slanje, postaviSlanje] = useState(false);
  const [prijava, postaviPrijavu] = useState(false);
  const naslovKoraka = useRef<HTMLHeadingElement>(null);
  const prijavaGreske = useRef<HTMLDivElement>(null);
  const danas = today();
  const trka = RACES[Number(distanca)];
  const nedelje = validDate(datum)
    ? Math.max(0, Math.ceil(daysBetween(danas, datum) / 7))
    : null;
  const minimum =
    trka?.weeks[nivoi.findIndex(([vrednost]) => vrednost === nivo)];
  const nazivNivoa = nivoi.find(([vrednost]) => vrednost === nivo)?.[1];
  const minuti = Number(tempo);
  const procena =
    trka && minuti >= 2 && minuti <= 30
      ? formatTime(minuti * Number(distanca) * 60)
      : '—';
  const podaci = {
    distanca,
    datum_trke: datum,
    nivo,
    tempo,
    km_odjednom: kilometri,
    dani: termini,
    dugi_dan: dugo,
  };
  const zaPregled =
    korak === 3 ? validatePlan({ ...podaci, ime: 'Trkač' }, danas).value : null;
  const prvaNedelja = zaPregled
    ? generatePlan(zaPregled).filter((trening) => trening.nedelja === 1)
    : [];
  const brzeNedelje = trka
    ? [...new Set([minimum ?? trka.weeks[0], 12, 18, 24])]
        .filter((broj) => broj >= (minimum ?? Math.min(...trka.weeks)))
        .sort((a, b) => a - b)
    : [];

  function izaberiDan(dan: number) {
    postaviTermine(
      termini.includes(dan)
        ? termini.filter((termin) => termin !== dan)
        : [...termini, dan],
    );
    if (dugo === String(dan)) postaviDugo('');
  }

  function otvoriKorak(sledeci: number) {
    postaviGreske({});
    postaviPrijavu(false);
    postaviKorak(sledeci);
    requestAnimationFrame(() => naslovKoraka.current?.focus());
  }

  function prikaziGreske(vrednosti: Record<string, string>) {
    postaviGreske(vrednosti);
    requestAnimationFrame(() => prijavaGreske.current?.focus());
  }

  async function napravi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (slanje) return;
    const provera = validatePlan({ ...podaci, ime: 'Trkač' }, danas);
    if (korak < 3) {
      const greskeKoraka = Object.fromEntries(
        Object.entries(provera.errors).filter(([polje]) =>
          koraci[korak].polja.includes(polje),
        ),
      );
      if (Object.keys(greskeKoraka).length) prikaziGreske(greskeKoraka);
      else otvoriKorak(korak + 1);
      return;
    }
    if (!provera.value) {
      const prvi = koraci.findIndex(({ polja }) =>
        polja.some((polje) => provera.errors[polje]),
      );
      if (prvi !== -1) postaviKorak(prvi);
      prikaziGreske(provera.errors);
      return;
    }
    postaviSlanje(true);
    postaviPrijavu(false);
    try {
      const { id } = await api<{ id: number }>('/api/planovi', 'POST', podaci);
      location.assign(planLink(id));
    } catch (error) {
      prikaziGreske(
        error instanceof ApiError && error.errors
          ? error.errors
          : { server: message(error) },
      );
      postaviPrijavu(error instanceof ApiError && error.status === 401);
      postaviSlanje(false);
    }
  }

  return (
    <section className="mt-rad mt-novi-plan">
      <header className="mt-rad-naslov">
        <h1>Novi plan treninga</h1>
        <p>Odaberi cilj i uskladi treninge sa svojim rasporedom.</p>
      </header>
      <ol className="mt-novi-koraci" aria-label="Koraci izrade plana">
        {koraci.map(({ naziv }, indeks) => (
          <li key={naziv} aria-current={korak === indeks ? 'step' : undefined}>
            {indeks < korak ? (
              <button
                type="button"
                disabled={slanje}
                onClick={() => otvoriKorak(indeks)}
              >
                <Check size={17} aria-hidden="true" />
                {naziv}
                <span className="mt-novi-samo-citaci">, završeni korak</span>
              </button>
            ) : (
              <span>
                <b>{indeks + 1}</b>
                {naziv}
              </span>
            )}
          </li>
        ))}
      </ol>
      <div className="mt-novi-raspored">
        <form
          className="mt-rad-forma mt-novi-forma"
          onSubmit={napravi}
          noValidate
          aria-busy={slanje}
        >
          <section
            className="mt-novi-korak"
            key={korak}
            aria-labelledby="novi-korak"
          >
            <h2 id="novi-korak" tabIndex={-1} ref={naslovKoraka}>
              <span className="mt-novi-samo-citaci">
                Korak {korak + 1} od {koraci.length}.{' '}
              </span>
              {koraci[korak].naslov}
            </h2>
            {korak === 0 && (
              <>
                <fieldset>
                  <legend>Distanca trke</legend>
                  <div className="mt-novi-distance">
                    {Object.entries(RACES).map(([vrednost, opcija]) => (
                      <label className="mt-novi-distanca" key={vrednost}>
                        <input
                          type="radio"
                          name="distanca"
                          value={vrednost}
                          checked={distanca === vrednost}
                          aria-invalid={Boolean(greske.distanca)}
                          onChange={() => postaviDistancu(vrednost)}
                        />
                        <span>{opcija.label}</span>
                        <Check size={19} aria-hidden="true" />
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="mt-novi-datum">
                  Datum trke
                  <input
                    name="datum_trke"
                    type="date"
                    value={datum}
                    min={addDays(danas, 1)}
                    max={addDays(danas, 365)}
                    aria-invalid={Boolean(greske.datum_trke)}
                    onChange={(event) => postaviDatum(event.target.value)}
                  />
                </label>
                {brzeNedelje.length > 0 && (
                  <div
                    className="mt-novi-brzo"
                    role="group"
                    aria-label="Brz izbor datuma trke"
                  >
                    {brzeNedelje.map((broj) => {
                      const predlog = addDays(danas, broj * 7);
                      return (
                        <button
                          key={broj}
                          type="button"
                          className="mt-rad-strelica"
                          aria-pressed={predlog === datum}
                          onClick={() => postaviDatum(predlog)}
                        >
                          Za {broj} nedelja
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
            {korak === 1 && (
              <div className="mt-rad-polja">
                <label>
                  Trenutni nivo
                  <select
                    name="nivo"
                    value={nivo}
                    onChange={(event) => postaviNivo(event.target.value)}
                    aria-invalid={Boolean(greske.nivo)}
                  >
                    <option value="">Izaberi nivo</option>
                    {nivoi.map(([vrednost, ime]) => (
                      <option key={vrednost} value={vrednost}>
                        {ime}
                      </option>
                    ))}
                  </select>
                </label>
                <div>
                  <label>
                    Trenutni tempo (min/km)
                    <input
                      name="tempo"
                      type="number"
                      step="any"
                      min="2"
                      max="30"
                      placeholder="7,5"
                      value={tempo}
                      onChange={(event) => postaviTempo(event.target.value)}
                      aria-describedby="tempo-pomoc"
                      aria-invalid={Boolean(greske.tempo)}
                    />
                  </label>
                  <small id="tempo-pomoc">
                    Tempo kojim sada možeš da trčiš.
                  </small>
                </div>
                <label className="mt-novi-kilometri">
                  Koliko kilometara možeš da pretrčiš odjednom?
                  <input
                    name="km_odjednom"
                    type="number"
                    step="any"
                    min="0"
                    max="100"
                    placeholder="8"
                    value={kilometri}
                    onChange={(event) => postaviKilometre(event.target.value)}
                    aria-invalid={Boolean(greske.km_odjednom)}
                  />
                </label>
              </div>
            )}
            {korak === 2 && (
              <>
                <fieldset aria-describedby="novi-dani-pomoc">
                  <legend>Treninzi tokom nedelje</legend>
                  <p id="novi-dani-pomoc">
                    Označi {trka?.days ?? 3}–5 dana. Ostali dani služe za odmor.
                  </p>
                  <div className="mt-novi-dani">
                    {dani.map((dan) => (
                      <label key={dan} className="mt-novi-dan">
                        <span aria-hidden="true">{kratkiDani[dan]}</span>
                        <input
                          type="checkbox"
                          name="dan"
                          value={dan}
                          checked={termini.includes(dan)}
                          aria-label={DAYS[dan]}
                          aria-invalid={Boolean(greske.dani)}
                          onChange={() => izaberiDan(dan)}
                        />
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="mt-novi-datum">
                  Dan za duže trčanje
                  <select
                    name="dugi_dan"
                    value={dugo}
                    onChange={(event) => postaviDugo(event.target.value)}
                    aria-invalid={Boolean(greske.dugi_dan)}
                  >
                    <option value="">Automatski, uz prednost vikendu</option>
                    {dani
                      .filter((dan) => termini.includes(dan))
                      .map((dan) => (
                        <option key={dan} value={dan}>
                          {DAYS[dan]}
                        </option>
                      ))}
                  </select>
                </label>
              </>
            )}
            {zaPregled && (
              <PregledNovogPlana
                plan={zaPregled}
                treninzi={prvaNedelja}
                nazivNivoa={nazivNivoa}
              />
            )}
          </section>
          {Object.keys(greske).length > 0 && (
            <div
              className="mt-rad-greska mt-novi-greska"
              role="alert"
              tabIndex={-1}
              ref={prijavaGreske}
            >
              <ul>
                {Object.values(greske).map((greska) => (
                  <li key={greska}>{greska}</li>
                ))}
              </ul>
              {prijava && <a href="/prijava">Otvori prijavu</a>}
            </div>
          )}
          <div className="mt-novi-akcije">
            {korak > 0 && (
              <button
                type="button"
                className="dugme-sporedno"
                disabled={slanje}
                onClick={() => otvoriKorak(korak - 1)}
              >
                <ArrowLeft size={18} aria-hidden="true" /> Nazad
              </button>
            )}
            <button type="submit" className="dugme" disabled={slanje}>
              {slanje
                ? 'Pripremam plan…'
                : ['Nastavi', 'Nastavi', 'Pregledaj plan', 'Napravi plan'][
                    korak
                  ]}{' '}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        </form>
        <RezimeNovogPlana
          trka={trka?.label}
          nedelje={nedelje}
          brojTreninga={termini.length}
          procena={procena}
          minimum={minimum}
        />
      </div>
    </section>
  );
}
