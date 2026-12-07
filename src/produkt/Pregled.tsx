import { ArrowRight, CalendarDays, Flag, Plus } from 'lucide-react';
import { km, planLink } from '../api.js';
import { addDays, daysBetween, RACES, today } from '../../shared/logic.js';
import { opterecenje, pocetakNedelje, uPeriodu, zbirKilometara } from '../../shared/napredak.js';
import { Prognoza } from './Prognoza.js';
import { datum, tempo, usePlanPodaci, vreme } from './podaci.js';

export function Pregled({ ime }: { ime: string }) {
  const { plan, planovi, setOdabran, ucitavanje, greska, ponovi } = usePlanPodaci();
  const danas = today();
  const ponedeljak = pocetakNedelje(danas);
  const nedelja = addDays(ponedeljak, 6);
  const treninzi = plan?.treninzi ?? [];
  const trening = treninzi.find(t => t.datum === danas);
  const ova = zbirKilometara(treninzi, ponedeljak, nedelja);
  const mesec = zbirKilometara(treninzi, danas.slice(0, 7) + '-01', danas);
  const proslo = uPeriodu(treninzi, ponedeljak, nedelja);
  const op = opterecenje(treninzi, danas);
  const ranije = opterecenje(treninzi, addDays(danas, -7));
  const naredna = treninzi.filter(t => t.zavrsen === 0 && t.datum > danas).slice(0, 4);
  const dani = Array.from({ length: 7 }, (_, i) => addDays(ponedeljak, i));
  const visina = Math.max(1, ...proslo.flatMap(t => [t.plan_km, t.stvarno_km ?? 0]));
  const odmor = dani.length - new Set(proslo.map(t => t.datum)).size;

  return <>
    <header className="radni-naslov"><div><p>{datum(danas, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <h1>Zdravo, {ime}.</h1></div>
      {planovi.length > 1 && <label>Aktivan plan<select value={plan?.id ?? ''} onChange={e => setOdabran(Number(e.target.value))}>
        {planovi.map(p => <option key={p.id} value={p.id}>{p.ime}</option>)}</select></label>}
    </header>
    {ucitavanje ? <p role="status">Učitavamo pregled treninga…</p> : greska ? <div role="alert" className="greska"><p>{greska}</p>
      <button className="dugme-sporedno" onClick={ponovi}>Pokušaj ponovo</button></div> : !plan ? <section className="prazno">
      <CalendarDays size={42} aria-hidden="true" /><h2>Odredi cilj za sledeću trku</h2>
      <p>Izaberi distancu, datum i dane za trčanje. Ovde će se pojaviti današnji trening i tvoj napredak.</p>
      <a className="dugme" href="/novi-plan"><Plus size={20} /> Napravi plan</a>
    </section> : <>
      <div className="pregled-uvod">
        <section className="danas-trening">
          <p>Današnji trening</p><h2>{trening?.tip ?? 'Dan za odmor'}</h2>
          {trening ? <>
            <p className="status-trening">{trening.zavrsen === 1 ? 'Završen' : trening.zavrsen === 2 ? 'Propušten' : 'Planiran'}</p>
            <dl><div><dt>Distanca</dt><dd>{km(trening.plan_km)} km</dd></div><div><dt>Tempo</dt>
              <dd>{trening.ciljni_tempo == null ? '—' : tempo(trening.ciljni_tempo / 60)} <small>min/km</small></dd></div>
              <div><dt>Trajanje</dt><dd>{trening.trajanje} min</dd></div></dl>
          </> : <p>U rasporedu nema treninga za danas.</p>}
          <a className="dugme-sporedno" href={planLink(plan.id) + (trening ? "&trening=" + trening.id : "")}>{trening?.zavrsen === 0 ? 'Otvori trening' : 'Otvori raspored'}<ArrowRight size={18} /></a>
        </section>
        <section className="trka-cilj">
          <Flag size={24} aria-hidden="true" /><h2>{RACES[plan.distanca]?.label ?? km(plan.distanca) + ' km'}</h2>
          <div className="odbrojavanje">{Math.max(0, daysBetween(danas, plan.datum_trke))}<span>dana do trke</span></div>
          <dl><div><dt>Datum</dt><dd>{datum(plan.datum_trke)}</dd></div><div><dt>Procena vremena</dt><dd>{vreme(plan.tempo * plan.distanca)}</dd></div>
            <div><dt>Tempo</dt><dd>{tempo(plan.tempo)} min/km</dd></div></dl>
          <a className="tekst-veza" href="/dnevnik#trka">Otvori pripremu za trku <ArrowRight size={17} /></a>
        </section>
      </div>
      <div className="pregled-mreza">
        <section className="nedeljni-grafik">
          <h2>Kilometraža</h2><p>{datum(ponedeljak)} – {datum(nedelja)}</p>
          <div className="metrike-red"><span><b>{km(ova.ostvareno)}</b> od {km(ova.planirano)} km ove nedelje</span><span><b>{km(mesec.ostvareno)}</b> km ovog meseca</span></div>
          <div className="stupci grafik-podaci" aria-label="Planirano i pretrčano po danima, u kilometrima">
            {dani.map(d => {
              const zapis = proslo.find(t => t.datum === d);
              const predvidjeno = zapis?.plan_km ?? 0;
              const rezultat = zapis?.zavrsen === 1 ? zapis.stvarno_km ?? 0 : 0;
              return <div key={d} title={km(predvidjeno) + ' km planirano · ' + km(rezultat) + ' km pretrčano'}>
                <span className="samo-citac">{km(predvidjeno)} planirano, {km(rezultat)} pretrčano</span>
                <span className="grafik-par"><i style={{ height: Math.max(2, predvidjeno / visina * 95) }} />
                  <i style={{ height: Math.max(2, rezultat / visina * 95) }} /></span><small>{datum(d, { weekday: 'short' })}</small>
              </div>;
            })}
          </div>
          <div className="legenda"><span>Planirano</span><span>Pretrčano</span></div>
        </section>
        <section className="red-sledeci"><h2>Sledeći treninzi</h2>
          {naredna.length ? <ul>{naredna.map(t => <li key={t.id}><a href={planLink(plan.id)}>
            <span><small>{datum(t.datum)}</small><b>{t.tip}</b></span><strong>{km(t.plan_km)} km</strong>
          </a></li>)}</ul> : <p>Nema predstojećih treninga.</p>}
          {naredna[0] && <Prognoza datum={naredna[0].datum} />}
        </section>
      </div>
      <section className="pregled-opterecenje">
        <div><h2>Opterećenje i oporavak</h2><p>{odmor} dana bez zakazanog treninga ove nedelje.</p></div>
        <div><b>{op.unosa ? op.zbir.toLocaleString('sr-Latn-RS') : '—'}</b><p>Opterećenje u poslednjih 7 dana</p>
          {!!op.nedostaje && <small>Ocena ili trajanje nedostaju za {op.nedostaje} treninga.</small>}
          {!!(op.unosa && ranije.unosa) && <small>Prethodnih 7 dana: {ranije.zbir.toLocaleString('sr-Latn-RS')}.</small>}</div>
        <a className="dugme-sporedno" href="/dnevnik#oporavak">Upiši oporavak <ArrowRight size={18} /></a>
      </section>
    </>}
  </>;
}
