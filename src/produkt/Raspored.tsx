import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import type {
  Dnevnik,
  Oporavak,
  Plan,
  PlanSummary,
  Training,
} from '../../shared/contracts.js';
import {
  addDays,
  DAYS,
  daysBetween,
  formatDate,
  RACES,
  today,
  weekday,
} from '../../shared/logic.js';
import { opterecenje } from '../../shared/napredak.js';
import { formatTime } from '../../shared/pace.js';
import { Detalji } from './DetaljiTreninga.js';
import { Prilagodi } from './PrilagodiPlan.js';
import { ApiError, api, km, message, planUrl } from '../api.js';
import { statusTreninga, ucitajPlan } from './podaci.js';
import './raspored.css';

const dani = [1, 2, 3, 4, 5, 6, 0];
const mesec = new Intl.DateTimeFormat('sr-Latn-RS', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const nazivTrke = (distanca: number) =>
  RACES[distanca]?.label ?? km(distanca) + ' km';
const status = (trening: Training) => statusTreninga(trening, today());

function terminMeseca(datum: string, razmak: number) {
  const vreme = new Date(datum);
  return new Date(
    Date.UTC(vreme.getUTCFullYear(), vreme.getUTCMonth() + razmak, 1),
  )
    .toISOString()
    .slice(0, 10);
}

export function Raspored() {
  const upit = new URLSearchParams(location.search);
  const [id, izaberiPlan] = useState(upit.get('id'));
  const [spisak, postaviSpisak] = useState<PlanSummary[]>();
  const [plan, postaviPlan] = useState<Plan>();
  const [oporavak, postaviOporavak] = useState<Oporavak>();
  const [greska, postaviGresku] = useState<{
    tekst: string;
    prijava: boolean;
  }>();
  const [obavestenje, postaviObavestenje] = useState('');
  const [ucitavanje, ponovi] = useState(0);
  const [izbor, postaviIzbor] = useState<number | null>(
    Number(upit.get('trening')) || null,
  );
  const [izmena, prikaziIzmenu] = useState(false);
  const [istorija, prikaziIstoriju] = useState(false);
  const [prikaz, postaviPrikaz] = useState<'nedelja' | 'mesec'>('nedelja');
  const [datum, postaviDatum] = useState('');
  const danas = today();

  useEffect(() => {
    let aktivno = true;
    void api<Dnevnik>('/api/dnevnik')
      .then((dnevnik) => {
        if (aktivno)
          postaviOporavak(
            dnevnik.oporavak.find((item) => item.datum === danas) ??
              dnevnik.oporavak.find(
                (item) => item.datum === addDays(danas, -1),
              ),
          );
      })
      .catch(() => {
        /* Raspored je dostupan i kad dnevnik nije učitan. */
      });
    return () => {
      aktivno = false;
    };
  }, [danas]);

  useEffect(() => {
    let aktivno = true;
    async function ucitaj() {
      try {
        const { planovi, plan: sledeci } = await ucitajPlan(Number(id));
        if (!aktivno) return;
        postaviSpisak(planovi);
        postaviPlan(sledeci);
      } catch (error) {
        if (aktivno)
          postaviGresku({
            tekst: message(error),
            prijava: error instanceof ApiError && error.status === 401,
          });
      }
    }
    void ucitaj();
    return () => {
      aktivno = false;
    };
  }, [id, ucitavanje]);

  function osvezi(tekst = '') {
    zatvoriTrening();
    prikaziIzmenu(false);
    postaviGresku(undefined);
    postaviObavestenje(tekst);
    ponovi((broj) => broj + 1);
  }

  function zatvoriTrening() {
    if (izbor) document.getElementById('raspored-trening-' + izbor)?.focus();
    postaviIzbor(null);
  }

  function promeniPlan(vrednost: string) {
    history.replaceState(null, '', '/moj-plan?id=' + vrednost);
    izaberiPlan(vrednost);
    postaviDatum('');
    postaviIzbor(null);
    postaviPlan(undefined);
    postaviSpisak(undefined);
    postaviObavestenje('');
    prikaziIzmenu(false);
  }

  if (!plan)
    return (
      <section className="mt-rad">
        <header className="mt-rad-naslov">
          <h1>Moj plan</h1>
        </header>
        {greska ? (
          <div role="alert">
            <p>{greska.tekst}</p>
            {greska.prijava ? (
              <a className="dugme" href="/prijava">
                Prijava
              </a>
            ) : (
              <button
                className="dugme"
                onClick={() => {
                  postaviGresku(undefined);
                  osvezi();
                }}
              >
                Pokušaj ponovo
              </button>
            )}
          </div>
        ) : spisak ? (
          <>
            <p>Još nemaš sačuvan plan.</p>
            <a className="dugme" href="/novi-plan">
              Napravi novi plan
            </a>
          </>
        ) : (
          <p role="status">Učitavam plan treninga…</p>
        )}
      </section>
    );

  const trening = plan.treninzi.find((item) => item.id === izbor);
  const fokus = datum || trening?.datum || danas;
  const aktivniDan =
    fokus < plan.pocetak
      ? plan.pocetak
      : fokus > plan.datum_trke
        ? plan.datum_trke
        : fokus;
  const nedelja = Math.floor(daysBetween(plan.pocetak, aktivniDan) / 7) + 1;
  const pocetak =
    prikaz === 'nedelja'
      ? addDays(plan.pocetak, (nedelja - 1) * 7)
      : terminMeseca(aktivniDan, 0);
  const kraj =
    prikaz === 'nedelja'
      ? addDays(pocetak, 6)
      : addDays(terminMeseca(aktivniDan, 1), -1);
  const datumi = Array.from(
    { length: daysBetween(pocetak, kraj) + 1 },
    (_, index) => addDays(pocetak, index),
  );
  const uPeriodu = plan.treninzi.filter(
    (item) => item.datum >= pocetak && item.datum <= kraj,
  );
  const zabelezeno = plan.treninzi
    .filter((item) => item.zavrsen !== 0)
    .toReversed();
  const pretrcano = uPeriodu.reduce(
    (suma, stavka) => suma + (stavka.stvarno_km ?? 0),
    0,
  );
  const trenutnoOpterecenje = opterecenje(plan.treninzi, danas);
  const prethodnoOpterecenje = opterecenje(plan.treninzi, addDays(danas, -7));
  const skok =
    !trenutnoOpterecenje.nedostaje &&
    !prethodnoOpterecenje.nedostaje &&
    prethodnoOpterecenje.zbir > 0 &&
    trenutnoOpterecenje.zbir / prethodnoOpterecenje.zbir >= 1.3;
  const slabOporavak =
    oporavak &&
    (oporavak.san < 6 || oporavak.zamor >= 8 || oporavak.osecaj <= 3);
  const imaBuduciTrening = plan.treninzi.some(
    (item) => item.datum > danas && item.zavrsen === 0 && item.plan_km > 0,
  );
  const bezTreninga = (dan: string) =>
    dan === plan.datum_trke
      ? 'Dan trke'
      : dan < plan.pocetak || dan > plan.datum_trke
        ? 'Van plana'
        : 'Odmor';
  function idi(razmak: number) {
    const odrediste =
      prikaz === 'nedelja'
        ? addDays(pocetak, razmak * 7)
        : terminMeseca(pocetak, razmak);
    postaviDatum(odrediste);
    postaviIzbor(null);
  }

  return (
    <section className="mt-rad">
      <header className="mt-rad-naslov mt-rad-red">
        <div>
          <h1>Moj plan</h1>
          <p>
            {nazivTrke(plan.distanca)} · Trka {formatDate(plan.datum_trke)}
          </p>
        </div>
        <a className="dugme-sporedno" href="/novi-plan">
          <Plus size={18} aria-hidden="true" /> Novi plan
        </a>
      </header>
      {greska && (
        <p className="mt-rad-greska" role="alert">
          {greska.tekst}
        </p>
      )}
      {obavestenje && (
        <p className="mt-rad-obavestenje" role="status">
          {obavestenje}
        </p>
      )}
      <div className="mt-rad-traka">
        <label className="mt-rad-plan">
          Izaberi sačuvani plan
          <select
            value={plan.id}
            onChange={(event) => promeniPlan(event.target.value)}
          >
            {spisak?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.ime} · {nazivTrke(item.distanca)} (
                {formatDate(item.datum_trke)})
              </option>
            ))}
          </select>
        </label>
        <div className="mt-rad-akcije">
          <button
            className="dugme-sporedno"
            aria-expanded={izmena}
            onClick={() => {
              prikaziIzmenu(!izmena);
              postaviIzbor(null);
            }}
          >
            Prilagodi plan
          </button>
          <button
            className="dugme-sporedno"
            aria-expanded={istorija}
            onClick={() => prikaziIstoriju(!istorija)}
          >
            Istorija
          </button>
        </div>
      </div>
      {(slabOporavak || skok) && imaBuduciTrening && (
        <aside className="mt-rad-editor">
          <h2>Razmotri dan odmora</h2>
          {slabOporavak && (
            <p>
              Poslednji unos o oporavku od {formatDate(oporavak.datum)} ukazuje
              na slabiji oporavak.
            </p>
          )}
          {skok && (
            <p>
              Zabeleženo opterećenje u poslednjih sedam dana poraslo je za{' '}
              {Math.round(
                100 *
                  (trenutnoOpterecenje.zbir / prethodnoOpterecenje.zbir - 1),
              )}
              % u odnosu na prethodnih sedam dana.
            </p>
          )}
          {!izmena && (
            <div>
              <button
                className="dugme-sporedno"
                onClick={() => {
                  prikaziIzmenu(true);
                  postaviIzbor(null);
                }}
              >
                Otvori prilagođavanje plana
              </button>
            </div>
          )}
        </aside>
      )}
      {izmena && (
        <Prilagodi
          key={plan.id}
          plan={plan}
          sacuvano={osvezi}
          zatvori={() => prikaziIzmenu(false)}
        />
      )}
      {istorija && (
        <section className="mt-rad-editor" aria-labelledby="raspored-istorija">
          <h2 id="raspored-istorija">Istorija treninga</h2>
          {zabelezeno.length ? (
            <ul className="mt-rad-istorija">
              {zabelezeno.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="mt-rad-link"
                    onClick={() => {
                      postaviDatum(item.datum);
                      postaviIzbor(item.id);
                      prikaziIzmenu(false);
                    }}
                  >
                    {formatDate(item.datum)} · {item.tip}
                  </button>
                  <span>
                    {status(item)}
                    {item.zavrsen === 1 && ' · ' + km(item.stvarno_km) + ' km'}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Ovde će se pojaviti evidentirani i propušteni treninzi.</p>
          )}
        </section>
      )}
      <section aria-labelledby="raspored-period">
        <header className="mt-rad-kontrola">
          <div className="mt-rad-akcije">
            <button
              className="mt-rad-strelica"
              aria-label="Prethodni period"
              disabled={pocetak <= plan.pocetak}
              onClick={() => idi(-1)}
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
            <button
              className="mt-rad-strelica"
              aria-label="Sledeći period"
              disabled={kraj >= plan.datum_trke}
              onClick={() => idi(1)}
            >
              <ArrowRight size={20} aria-hidden="true" />
            </button>
            <button
              className="mt-rad-link"
              onClick={() => {
                postaviDatum(danas);
                postaviIzbor(null);
              }}
            >
              Danas
            </button>
          </div>
          <div
            className="mt-rad-akcije"
            role="group"
            aria-label="Prikaz rasporeda"
          >
            <button
              type="button"
              aria-pressed={prikaz === 'nedelja'}
              onClick={() => postaviPrikaz('nedelja')}
            >
              Nedelja
            </button>
            <button
              type="button"
              aria-pressed={prikaz === 'mesec'}
              onClick={() => postaviPrikaz('mesec')}
            >
              Mesec
            </button>
          </div>
        </header>
        <div className="mt-rad-red mt-rad-period">
          <h2 id="raspored-period">
            {prikaz === 'nedelja'
              ? 'Nedelja ' + nedelja
              : mesec.format(new Date(pocetak))}
          </h2>
          <p>
            {prikaz === 'nedelja' && (
              <>
                {formatDate(pocetak)} – {formatDate(kraj)} ·{' '}
              </>
            )}
            {km(uPeriodu.reduce((suma, stavka) => suma + stavka.plan_km, 0))} km
            planirano · {km(pretrcano)} km evidentirano
          </p>
        </div>
        {trening && (
          <Detalji
            key={trening.id}
            plan={plan}
            trening={trening}
            sacuvano={osvezi}
            zatvori={zatvoriTrening}
          />
        )}
        <ol
          className={
            'mt-rad-kalendar' + (prikaz === 'mesec' ? ' mt-rad-mesec' : '')
          }
        >
          {datumi.map((dan, index) => {
            const stavke = uPeriodu.filter((item) => item.datum === dan);
            return (
              <li
                key={dan}
                style={
                  prikaz === 'mesec' && index === 0
                    ? { gridColumnStart: ((weekday(dan) + 6) % 7) + 1 }
                    : undefined
                }
                data-danas={dan === danas}
              >
                <time
                  dateTime={dan}
                  aria-current={dan === danas ? 'date' : undefined}
                >
                  <strong>{formatDate(dan)}</strong>
                  <span>{dan === danas ? 'Danas' : DAYS[weekday(dan)]}</span>
                </time>
                {stavke.length ? (
                  stavke.map((item) => (
                    <button
                      key={item.id}
                      id={'raspored-trening-' + item.id}
                      type="button"
                      aria-expanded={izbor === item.id}
                      className="mt-rad-trening"
                      onClick={() => {
                        postaviDatum(dan);
                        postaviIzbor(izbor === item.id ? null : item.id);
                        prikaziIzmenu(false);
                      }}
                    >
                      <strong>{item.tip}</strong>
                      <span>
                        {item.plan_km > 0
                          ? km(item.plan_km) + ' km · ' + item.trajanje + ' min'
                          : 'Dodatna aktivnost'}
                      </span>
                      <small data-status={item.zavrsen}>
                        {status(item)}
                        {item.zavrsen === 1 && (
                          <>
                            {' '}
                            ·{' '}
                            {item.opcija === 'cucnjevi'
                              ? 'Čučnjevi'
                              : km(item.stvarno_km) + ' km'}{' '}
                            / {km(item.stvarno_min)} min
                          </>
                        )}
                      </small>
                    </button>
                  ))
                ) : (
                  <span className="mt-rad-odmor">{bezTreninga(dan)}</span>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </section>
  );
}
