import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import type { Dnevnik, Oporavak, Plan, PlanSummary, Training } from '../../shared/contracts.js';
import { addDays, DAYS, daysBetween, formatDate, RACES, today, weekday } from '../../shared/logic.js';
import { opterecenje } from '../../shared/napredak.js';
import { formatTime } from '../../shared/pace.js';
import { Prognoza } from './Prognoza.js';
import { ApiError, api, getPlan, km, listPlans, message, planUrl } from '../api.js';
import './raspored.css';

const dani = [1, 2, 3, 4, 5, 6, 0];
const mesec = new Intl.DateTimeFormat('sr-Latn-RS', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const nazivTrke = (distanca: number) => RACES[distanca]?.label ?? km(distanca) + ' km';
const status = (trening: Training) => trening.zavrsen === 1 ? 'Evidentirano' : trening.zavrsen === 2 ? 'Propušteno' : trening.datum < today() ? 'Bez zapisa' : 'Planirano';

function terminMeseca(datum: string, razmak: number) {
  const vreme = new Date(datum);
  return new Date(Date.UTC(vreme.getUTCFullYear(), vreme.getUTCMonth() + razmak, 1)).toISOString().slice(0, 10);
}

export function Raspored() {
  const upit = new URLSearchParams(location.search);
  const [id, izaberiPlan] = useState(upit.get('id'));
  const [spisak, postaviSpisak] = useState<PlanSummary[]>();
  const [plan, postaviPlan] = useState<Plan>();
  const [oporavak, postaviOporavak] = useState<Oporavak>();
  const [greska, postaviGresku] = useState<{ tekst: string; prijava: boolean }>();
  const [obavestenje, postaviObavestenje] = useState('');
  const [ucitavanje, ponovi] = useState(0);
  const [izbor, postaviIzbor] = useState<number | null>(Number(upit.get('trening')) || null);
  const [izmena, prikaziIzmenu] = useState(false);
  const [istorija, prikaziIstoriju] = useState(false);
  const [prikaz, postaviPrikaz] = useState<'nedelja' | 'mesec'>('nedelja');
  const [datum, postaviDatum] = useState('');
  const danas = today();

  useEffect(() => {
    let aktivno = true;
    void api<Dnevnik>('/api/dnevnik').then(dnevnik => {
      if (aktivno) postaviOporavak(dnevnik.oporavak.find(item => item.datum === danas) ??
        dnevnik.oporavak.find(item => item.datum === addDays(danas, -1)));
    }).catch(() => { /* Raspored je dostupan i kad dnevnik nije učitan. */ });
    return () => { aktivno = false; };
  }, [danas]);

  useEffect(() => {
    let aktivno = true;
    async function ucitaj() {
      try {
        const planovi = await listPlans();
        const izabrani = planovi.find(plan => String(plan.id) === id) ?? planovi[0];
        const sledeci = izabrani ? await getPlan(izabrani.id) : undefined;
        if (!aktivno) return;
        postaviSpisak(planovi);
        postaviPlan(sledeci);
      } catch (error) {
        if (aktivno) postaviGresku({ tekst: message(error), prijava: error instanceof ApiError && error.status === 401 });
      }
    }
    void ucitaj();
    return () => { aktivno = false; };
  }, [id, ucitavanje]);

  function osvezi(tekst = '') {
    zatvoriTrening();
    prikaziIzmenu(false);
    postaviGresku(undefined);
    postaviObavestenje(tekst);
    ponovi(broj => broj + 1);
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

  if (!plan) return <section className="mt-rad">
    <header className="mt-rad-naslov"><h1>Moj plan</h1></header>
    {greska ? <div role="alert"><p>{greska.tekst}</p>{greska.prijava ? <a className="dugme" href="/prijava">Prijava</a> :
      <button className="dugme" onClick={() => { postaviGresku(undefined); osvezi(); }}>Pokušaj ponovo</button>}</div> :
      spisak ? <><p>Još nemaš sačuvan plan.</p><a className="dugme" href="/novi-plan">Napravi novi plan</a></> :
        <p role="status">Učitavam plan treninga…</p>}
  </section>;

  const trening = plan.treninzi.find(item => item.id === izbor);
  const fokus = datum || trening?.datum || danas;
  const aktivniDan = fokus < plan.pocetak ? plan.pocetak : fokus > plan.datum_trke ? plan.datum_trke : fokus;
  const nedelja = Math.floor(daysBetween(plan.pocetak, aktivniDan) / 7) + 1;
  const pocetak = prikaz === 'nedelja' ? addDays(plan.pocetak, (nedelja - 1) * 7) : terminMeseca(aktivniDan, 0);
  const kraj = prikaz === 'nedelja' ? addDays(pocetak, 6) : addDays(terminMeseca(aktivniDan, 1), -1);
  const datumi = Array.from({ length: daysBetween(pocetak, kraj) + 1 }, (_, index) => addDays(pocetak, index));
  const uPeriodu = plan.treninzi.filter(item => item.datum >= pocetak && item.datum <= kraj);
  const zabelezeno = plan.treninzi.filter(item => item.zavrsen !== 0).toReversed();
  const pretrcano = uPeriodu.reduce((suma, stavka) => suma + (stavka.stvarno_km ?? 0), 0);
  const trenutnoOpterecenje = opterecenje(plan.treninzi, danas);
  const prethodnoOpterecenje = opterecenje(plan.treninzi, addDays(danas, -7));
  const skok = !trenutnoOpterecenje.nedostaje && !prethodnoOpterecenje.nedostaje &&
    prethodnoOpterecenje.zbir > 0 && trenutnoOpterecenje.zbir / prethodnoOpterecenje.zbir >= 1.3;
  const slabOporavak = oporavak && (oporavak.san < 6 || oporavak.zamor >= 8 || oporavak.osecaj <= 3);
  const imaBuduciTrening = plan.treninzi.some(item => item.datum > danas && item.zavrsen === 0 && item.plan_km > 0);
  const bezTreninga = (dan: string) => dan === plan.datum_trke ? 'Dan trke' : dan < plan.pocetak || dan > plan.datum_trke ? 'Van plana' : 'Odmor';
  function idi(razmak: number) {
    const odrediste = prikaz === 'nedelja' ? addDays(pocetak, razmak * 7) : terminMeseca(pocetak, razmak);
    postaviDatum(odrediste);
    postaviIzbor(null);
  }

  return <section className="mt-rad">
    <header className="mt-rad-naslov mt-rad-red">
      <div><h1>Moj plan</h1><p>{nazivTrke(plan.distanca)} · Trka {formatDate(plan.datum_trke)}</p></div>
      <a className="dugme-sporedno" href="/novi-plan"><Plus size={18} aria-hidden="true" /> Novi plan</a>
    </header>
    {greska && <p className="mt-rad-greska" role="alert">{greska.tekst}</p>}
    {obavestenje && <p className="mt-rad-obavestenje" role="status">{obavestenje}</p>}
    <div className="mt-rad-traka">
      <label className="mt-rad-plan">Izaberi sačuvani plan<select value={plan.id} onChange={event => promeniPlan(event.target.value)}>
        {spisak?.map(item => <option key={item.id} value={item.id}>{item.ime} · {nazivTrke(item.distanca)} ({formatDate(item.datum_trke)})</option>)}
      </select></label>
      <div className="mt-rad-akcije">
        <button className="dugme-sporedno" aria-expanded={izmena} onClick={() => { prikaziIzmenu(!izmena); postaviIzbor(null); }}>Prilagodi plan</button>
        <button className="dugme-sporedno" aria-expanded={istorija} onClick={() => prikaziIstoriju(!istorija)}>Istorija</button>
      </div>
    </div>
    {(slabOporavak || skok) && imaBuduciTrening && <aside className="mt-rad-editor">
      <h2>Razmotri dan odmora</h2>
      {slabOporavak && <p>Poslednji unos o oporavku od {formatDate(oporavak.datum)} ukazuje na slabiji oporavak.</p>}
      {skok && <p>Zabeleženo opterećenje u poslednjih sedam dana poraslo je za {Math.round(100 *
        (trenutnoOpterecenje.zbir / prethodnoOpterecenje.zbir - 1))}% u odnosu na prethodnih sedam dana.</p>}
      {!izmena && <div><button className="dugme-sporedno" onClick={() => { prikaziIzmenu(true); postaviIzbor(null); }}>Otvori prilagođavanje plana</button></div>}
    </aside>}
    {izmena && <Prilagodi key={plan.id} plan={plan} sacuvano={osvezi} zatvori={() => prikaziIzmenu(false)} />}
    {istorija && <section className="mt-rad-editor" aria-labelledby="raspored-istorija">
      <h2 id="raspored-istorija">Istorija treninga</h2>
      {zabelezeno.length ? <ul className="mt-rad-istorija">{zabelezeno.map(item => <li key={item.id}>
        <button type="button" className="mt-rad-link" onClick={() => { postaviDatum(item.datum); postaviIzbor(item.id); prikaziIzmenu(false); }}>
          {formatDate(item.datum)} · {item.tip}</button><span>{status(item)}{item.zavrsen === 1 && ' · ' + km(item.stvarno_km) + ' km'}</span>
      </li>)}</ul> : <p>Ovde će se pojaviti evidentirani i propušteni treninzi.</p>}
    </section>}
    <section aria-labelledby="raspored-period">
      <header className="mt-rad-kontrola">
        <div className="mt-rad-akcije">
          <button className="mt-rad-strelica" aria-label="Prethodni period" disabled={pocetak <= plan.pocetak} onClick={() => idi(-1)}><ArrowLeft size={20} aria-hidden="true" /></button>
          <button className="mt-rad-strelica" aria-label="Sledeći period" disabled={kraj >= plan.datum_trke} onClick={() => idi(1)}><ArrowRight size={20} aria-hidden="true" /></button>
          <button className="mt-rad-link" onClick={() => { postaviDatum(danas); postaviIzbor(null); }}>Danas</button>
        </div>
        <div className="mt-rad-akcije" role="group" aria-label="Prikaz rasporeda">
          <button type="button" aria-pressed={prikaz === 'nedelja'} onClick={() => postaviPrikaz('nedelja')}>Nedelja</button>
          <button type="button" aria-pressed={prikaz === 'mesec'} onClick={() => postaviPrikaz('mesec')}>Mesec</button>
        </div>
      </header>
      <div className="mt-rad-red mt-rad-period">
        <h2 id="raspored-period">{prikaz === 'nedelja' ? 'Nedelja ' + nedelja : mesec.format(new Date(pocetak))}</h2>
        <p>{prikaz === 'nedelja' && <>{formatDate(pocetak)} – {formatDate(kraj)} · </>}
          {km(uPeriodu.reduce((suma, stavka) => suma + stavka.plan_km, 0))} km planirano · {km(pretrcano)} km evidentirano</p>
      </div>
      {trening && <Detalji key={trening.id} plan={plan} trening={trening} sacuvano={osvezi} zatvori={zatvoriTrening} />}
      <ol className={'mt-rad-kalendar' + (prikaz === 'mesec' ? ' mt-rad-mesec' : '')}>
        {datumi.map((dan, index) => {
          const stavke = uPeriodu.filter(item => item.datum === dan);
          return <li key={dan} style={prikaz === 'mesec' && index === 0 ? { gridColumnStart: ((weekday(dan) + 6) % 7) + 1 } : undefined} data-danas={dan === danas}>
            <time dateTime={dan} aria-current={dan === danas ? 'date' : undefined}>
              <strong>{formatDate(dan)}</strong><span>{dan === danas ? 'Danas' : DAYS[weekday(dan)]}</span>
            </time>
            {stavke.length ? stavke.map(item => <button key={item.id} id={'raspored-trening-' + item.id} type="button" aria-expanded={izbor === item.id}
              className="mt-rad-trening" onClick={() => { postaviDatum(dan); postaviIzbor(izbor === item.id ? null : item.id); prikaziIzmenu(false); }}>
              <strong>{item.tip}</strong><span>{item.plan_km > 0 ? km(item.plan_km) + ' km · ' + item.trajanje + ' min' : 'Dodatna aktivnost'}</span>
              <small data-status={item.zavrsen}>{status(item)}{item.zavrsen === 1 &&
                <> · {item.opcija === 'cucnjevi' ? 'Čučnjevi' : km(item.stvarno_km) + ' km'} / {km(item.stvarno_min)} min</>}</small>
            </button>) : <span className="mt-rad-odmor">{bezTreninga(dan)}</span>}
          </li>;
        })}
      </ol>
    </section>
  </section>;
}

function Detalji({ plan, trening, sacuvano, zatvori }: { plan: Plan; trening: Training; sacuvano: (tekst: string) => void; zatvori: () => void }) {
  const [greska, upisiGresku] = useState('');
  const [slanje, postaviSlanje] = useState(false);
  const [opcija, postaviOpciju] = useState(trening.opcija);
  const [pomeranje, postaviPomeranje] = useState(false);
  const naslov = useRef<HTMLHeadingElement>(null);
  const danas = today();
  const sutra = addDays(danas, 1);
  useEffect(() => { naslov.current?.focus(); }, []);

  async function posalji(podaci: object, obavestenje: string) {
    postaviSlanje(true);
    upisiGresku('');
    try {
      await api(planUrl(plan.id) + '/treninzi/' + trening.id, 'PATCH', podaci);
      sacuvano(obavestenje);
    } catch (error) {
      upisiGresku(message(error));
      postaviSlanje(false);
    }
  }

  function sacuvaj(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const polja = new FormData(event.currentTarget);
    const napor = polja.get('napor');
    void posalji({ opcija, stvarno_km: opcija === 'cucnjevi' ? 0 : Number(polja.get('stvarno_km')),
      stvarno_min: Number(polja.get('stvarno_min')), zavrsen: 1, ...(napor ? { napor: Number(napor) } : {}) }, 'Rezultat je sačuvan.');
  }

  return <section className="mt-rad-editor" aria-labelledby="raspored-detalji" aria-busy={slanje}>
    <div className="mt-rad-red">
      <div><h3 id="raspored-detalji" tabIndex={-1} ref={naslov}>{trening.tip}</h3><p>{formatDate(trening.datum)} · {status(trening)}</p></div>
      <button type="button" className="mt-rad-link" disabled={slanje} onClick={zatvori}>Zatvori detalje</button>
    </div>
    {trening.plan_km > 0 && <p>Planirano {km(trening.plan_km)} km · {trening.trajanje} min
      {Boolean(trening.ciljni_tempo) && <> · {formatTime(trening.ciljni_tempo!, false)} min/km</>}</p>}
    {trening.datum >= danas && trening.plan_km > 0 && <Prognoza datum={trening.datum} tip={trening.tip} />}
    {trening.plan_km > 0 && <p>Intenzitet: lagano, tempom pri kojem možeš da razgovaraš.
      {trening.tip.startsWith('Dugo') && ' Predviđeno je više vremena na nogama.'}
      {trening.tip.toLowerCase().includes('hodanje') && ' Smenjuj hodanje i lagano trčanje.'}</p>}
    {trening.zavrsen === 1 && <p>Zabeleženo {trening.opcija === 'cucnjevi' ? 'čučnjevi' : km(trening.stvarno_km) + ' km'}
      {' · '}{km(trening.stvarno_min)} min{trening.napor && <> · Napor {trening.napor}/10</>}</p>}
    {trening.datum <= danas && <form className="mt-rad-forma" onSubmit={sacuvaj}>
      {trening.plan_km > 0 && !trening.tip.startsWith('Dugo') && <label>Vrsta aktivnosti<select value={opcija}
        onChange={event => postaviOpciju(event.target.value === 'cucnjevi' ? 'cucnjevi' : 'trcanje')}>
        <option value="trcanje">Trčanje</option><option value="cucnjevi">Čučnjevi</option>
      </select></label>}
      <div className="mt-rad-polja">
        {opcija === 'trcanje' && <label>Pređena kilometraža (km)<input name="stvarno_km" defaultValue={trening.stvarno_km || ''}
          type="number" min="0.01" max="150" step="any" required /></label>}
        <label>Trajanje (min)<input name="stvarno_min" defaultValue={trening.stvarno_min || ''}
          type="number" min="0.01" max="1440" step="any" required /></label>
        <label>Osećaj napora (1–10)<input name="napor" defaultValue={trening.napor ?? ''} type="number" min="1" max="10" /></label>
      </div>
      <div className="mt-rad-akcije">
        <button className="dugme" disabled={slanje}>{trening.zavrsen === 1 ? 'Sačuvaj izmene' : 'Unesi rezultat'}</button>
        {trening.zavrsen !== 2 && <button type="button" className="dugme-sporedno" disabled={slanje}
          onClick={() => void posalji({ opcija: 'trcanje', zavrsen: 2 }, 'Trening je označen kao propušten.')}>Označi kao propušteno</button>}
        {trening.zavrsen !== 0 && <button type="button" className="mt-rad-link" disabled={slanje}
          onClick={() => void posalji({ opcija: 'trcanje', zavrsen: 0 }, 'Zapis treninga je poništen.')}>Poništi zapis</button>}
      </div>
    </form>}
    {trening.zavrsen === 0 && trening.plan_km > 0 && trening.datum > danas && <button type="button" className="mt-rad-link" aria-expanded={pomeranje} onClick={() => postaviPomeranje(!pomeranje)}>Pomeri trening</button>}
    {pomeranje && <form className="mt-rad-akcije" onSubmit={event => {
      event.preventDefault();
      const datum = new FormData(event.currentTarget).get('datum');
      if (datum === trening.datum) {
        upisiGresku('Izaberi datum različit od postojećeg.');
        return;
      }
      void posalji({ datum }, 'Trening je pomeren.');
    }}>
      <label>Novi datum<input name="datum" type="date" min={sutra > plan.pocetak ? sutra : plan.pocetak}
        max={addDays(plan.datum_trke, -1)} required /></label>
      <button className="dugme-sporedno" disabled={slanje}>Potvrdi pomeranje</button>
    </form>}
    {greska && <p className="mt-rad-greska" role="alert">{greska}</p>}
  </section>;
}

function Prilagodi({ plan, sacuvano, zatvori }: { plan: Plan; sacuvano: (tekst: string) => void; zatvori: () => void }) {
  const [greska, upisiGresku] = useState('');
  const [slanje, postaviSlanje] = useState(false);
  const [potvrda, postaviPotvrdu] = useState<{ datum_trke?: string; tempo?: number; dani?: number[]; odmor?: boolean }>();
  const [brisanje, potvrdiBrisanje] = useState(false);
  const [preimenovanje, prikaziPreimenovanje] = useState(false);
  const radniDani = JSON.parse(plan.dani) as number[];
  const sledeci = plan.treninzi.find(item => item.datum > today() && item.zavrsen === 0 && item.plan_km > 0);

  async function potvrdi() {
    if (!potvrda) return;
    upisiGresku('');
    postaviSlanje(true);
    try {
      await api(planUrl(plan.id) + '/prilagodi', 'POST', potvrda);
      sacuvano(potvrda.odmor ? 'Trening je zamenjen danom odmora.' : 'Plan je prilagođen.');
    } catch (error) {
      upisiGresku(message(error));
      postaviSlanje(false);
    }
  }

  async function promeniPlan(metod: 'PATCH' | 'DELETE', podaci?: object) {
    upisiGresku('');
    postaviSlanje(true);
    try {
      await api(planUrl(plan.id), metod, podaci);
      if (metod === 'DELETE') location.assign('/moj-plan');
      else sacuvano('Ime plana je sačuvano.');
    } catch (error) {
      upisiGresku(message(error));
      postaviSlanje(false);
    }
  }

  function pripremi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const polja = new FormData(event.currentTarget);
    const noviDatum = String(polja.get('datum_trke'));
    const noviTempo = Number(polja.get('tempo'));
    const noviDani = polja.getAll('dan').map(Number);
    const promene = {
      ...(noviDatum !== plan.datum_trke ? { datum_trke: noviDatum } : {}),
      ...(noviTempo !== plan.tempo ? { tempo: noviTempo } : {}),
      ...(noviDani.length !== radniDani.length || noviDani.some(dan => !radniDani.includes(dan)) ? { dani: noviDani } : {}),
    };
    if (!Object.keys(promene).length) {
      upisiGresku('Promeni datum, tempo ili dane treninga.');
      return;
    }
    upisiGresku('');
    postaviPotvrdu(promene);
  }

  return <section className="mt-rad-editor" aria-labelledby="raspored-izmena">
    <div className="mt-rad-red"><h2 id="raspored-izmena">Prilagodi plan</h2><button className="mt-rad-link" disabled={slanje} onClick={zatvori}>Zatvori izmene</button></div>
    <form className="mt-rad-forma" onSubmit={pripremi} onChange={() => postaviPotvrdu(undefined)}>
      <div className="mt-rad-polja">
        <label>Novi datum trke<input name="datum_trke" type="date" defaultValue={plan.datum_trke} required /></label>
        <label>Ciljni tempo (min/km)<input name="tempo" type="number" defaultValue={plan.tempo} min="2" max="30" step="any" required /></label>
      </div>
      <fieldset><legend>Dani za trening</legend><div className="mt-rad-dani">
        {dani.map(dan => <label key={dan}><input name="dan" type="checkbox" value={dan} defaultChecked={radniDani.includes(dan)} />{DAYS[dan]}</label>)}
      </div></fieldset>
      <div className="mt-rad-akcije">
        <button className="dugme-sporedno" disabled={slanje}>Pregledaj izmene</button>
        <button type="button" className="mt-rad-link" disabled={slanje || !sledeci} onClick={() => { postaviPotvrdu({ odmor: true }); upisiGresku(''); }}>Predloži dan odmora</button>
      </div>
    </form>
    {potvrda && <div className="mt-rad-potvrda" role="status">
      <p>{potvrda.odmor && sledeci
        ? `${sledeci.tip} (${km(sledeci.plan_km)} km, ${formatDate(sledeci.datum)}) biće zamenjen odmorom.`
        : 'Izmene će preračunati buduće treninge.'}</p>
      {!potvrda.odmor && <ul>
        {potvrda.datum_trke && <li>Datum trke {formatDate(potvrda.datum_trke)}</li>}
        {potvrda.tempo !== undefined && <li>Tempo {formatTime(potvrda.tempo * 60, false)} min/km</li>}
        {potvrda.dani && <li>Dani treninga {potvrda.dani.map(dan => DAYS[dan]).join(', ') || 'nisu izabrani'}</li>}
      </ul>}
      <div className="mt-rad-akcije"><button className="dugme" disabled={slanje} onClick={() => void potvrdi()}>Potvrdi {potvrda.odmor ? 'odmor' : 'izmene'}</button>
        <button className="mt-rad-link" disabled={slanje} onClick={() => postaviPotvrdu(undefined)}>Otkaži</button></div>
    </div>}
    <div className="mt-rad-akcije">
      <button type="button" className="mt-rad-link" disabled={slanje} aria-expanded={preimenovanje} onClick={() => prikaziPreimenovanje(!preimenovanje)}>Uredi ime plana</button>
      <button type="button" className="mt-rad-link" disabled={slanje} aria-expanded={brisanje} onClick={() => potvrdiBrisanje(!brisanje)}>Obriši plan</button>
    </div>
    {preimenovanje && <form className="mt-rad-akcije" onSubmit={event => {
      event.preventDefault();
      void promeniPlan('PATCH', { ime: new FormData(event.currentTarget).get('ime') });
    }}><label>Ime ili nadimak plana<input name="ime" defaultValue={plan.ime} maxLength={60} required /></label>
      <button className="dugme-sporedno" disabled={slanje}>Sačuvaj ime</button>
    </form>}
    {brisanje && <div className="mt-rad-potvrda">
      <p>Brisanjem plana uklonićeš i sve njegove treninge i rezultate.</p>
      <div className="mt-rad-akcije">
        <button className="dugme-sporedno" disabled={slanje} onClick={() => void promeniPlan('DELETE')}>Potvrdi brisanje</button>
        <button className="mt-rad-link" disabled={slanje} onClick={() => potvrdiBrisanje(false)}>Otkaži brisanje</button>
      </div>
    </div>}
    {greska && <p className="mt-rad-greska" role="alert">{greska}</p>}
  </section>;
}
