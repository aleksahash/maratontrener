import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleMinus,
  Clock3,
  Flag,
  Footprints,
  Goal,
  Plus,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { km, planLink } from '../api.js';
import type { Plan, Training } from '../../shared/contracts.js';
import { addDays, daysBetween, RACES, today } from '../../shared/logic.js';
import {
  opterecenje,
  pocetakNedelje,
  uPeriodu,
  zbirKilometara,
} from '../../shared/napredak.js';
import { Prognoza } from './Prognoza.js';
import {
  datum,
  statusTreninga,
  tempo,
  usePlanPodaci,
  vreme,
} from './podaci.js';
import './pregled.css';

const oznakaDana = { day: 'numeric', month: 'short' } as const;
const punDatum = (dan: string) => {
  const tekst = datum(dan, { weekday: 'long', day: 'numeric', month: 'long' });
  return tekst.charAt(0).toLocaleUpperCase('sr-Latn-RS') + tekst.slice(1);
};
const statusPregleda = (trening: Training, danas: string) =>
  statusTreninga(trening, danas, 'pregled');

function Krugovi() {
  return (
    <div className="pr-krugovi" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}

function StatistikaTreninga({ trening }: { trening: Training }) {
  const ostvaren = trening.zavrsen === 1;
  return (
    <dl className="pr-trening-mere">
      <div>
        <dt>
          <Footprints size={15} aria-hidden="true" /> Planirana distanca
        </dt>
        <dd>
          {km(trening.plan_km)} <small>km</small>
        </dd>
      </div>
      <div>
        <dt>
          <Clock3 size={15} aria-hidden="true" /> Planirano trajanje
        </dt>
        <dd>
          {trening.trajanje} <small>min</small>
        </dd>
      </div>
      <div>
        <dt>
          <Timer size={15} aria-hidden="true" /> Ciljni tempo
        </dt>
        <dd>
          {trening.ciljni_tempo == null ? (
            '—'
          ) : (
            <>
              {tempo(trening.ciljni_tempo / 60)} <small>min/km</small>
            </>
          )}
        </dd>
      </div>
      {ostvaren && trening.stvarno_km != null && (
        <div>
          <dt>
            <Check size={15} aria-hidden="true" /> Pretrčano
          </dt>
          <dd>
            {km(trening.stvarno_km)} <small>km</small>
          </dd>
        </div>
      )}
    </dl>
  );
}

function Kilometraza({ plan, ponedeljak }: { plan: Plan; ponedeljak: string }) {
  const [brojNedelja, postaviBrojNedelja] = useState(1);
  const aktuelna = brojNedelja === 1;
  const od = addDays(ponedeljak, (1 - brojNedelja) * 7);
  const doDatuma = addDays(ponedeljak, 6);
  const period = zbirKilometara(plan.treninzi, od, doDatuma);
  const stubovi = Array.from({ length: aktuelna ? 7 : brojNedelja }, (_, i) => {
    const pocetak = addDays(od, aktuelna ? i : i * 7);
    const kraj = aktuelna ? pocetak : addDays(pocetak, 6);
    return { pocetak, kraj, ...zbirKilometara(plan.treninzi, pocetak, kraj) };
  });
  const korak = Math.max(
    1,
    Math.ceil(
      Math.max(...stubovi.flatMap((stub) => [stub.planirano, stub.ostvareno])) /
        3,
    ),
  );
  const skala = korak * 3;
  const punjenje = period.planirano
    ? Math.min(100, (period.ostvareno / period.planirano) * 100)
    : 0;

  return (
    <section className="pr-km" aria-labelledby="pr-km-naslov">
      <header className="pr-sekcija-naslov">
        <div>
          <h2 id="pr-km-naslov">Kilometraža</h2>
          <p>
            {datum(od, oznakaDana)} – {datum(doDatuma, oznakaDana)}
          </p>
        </div>
        <div className="pr-period" aria-label="Period kilometraže" role="group">
          <button
            type="button"
            aria-pressed={aktuelna}
            onClick={() => postaviBrojNedelja(1)}
          >
            1 nedelja
          </button>
          <button
            type="button"
            aria-pressed={!aktuelna}
            onClick={() => postaviBrojNedelja(4)}
          >
            4 nedelje
          </button>
        </div>
      </header>
      <div className="pr-km-zbir" aria-live="polite">
        <strong>
          {km(period.ostvareno)} <small>km</small>
        </strong>
        <span>pretrčano od {km(period.planirano)} km plana</span>
      </div>
      <div className="pr-km-napredak" aria-hidden="true">
        <span style={{ width: punjenje + '%' }} />
      </div>
      {period.planirano === 0 && period.ostvareno === 0 ? (
        <p className="pr-km-prazno">Nema kilometraže u ovom periodu.</p>
      ) : (
        <div className="pr-grafik-okvir" key={brojNedelja}>
          <div className="pr-grafik-skala" aria-hidden="true">
            {[3, 2, 1, 0].map((n) => (
              <span key={n}>{km(n * korak)}</span>
            ))}
          </div>
          <ul
            className="pr-grafik"
            aria-label="Planirano i pretrčano u kilometrima"
          >
            {stubovi.map(({ pocetak, kraj, planirano, ostvareno }) => {
              const dan = aktuelna
                ? datum(pocetak, { weekday: 'short' })
                : datum(pocetak, oznakaDana);
              const raspon = aktuelna
                ? datum(pocetak, { weekday: 'long', ...oznakaDana })
                : datum(pocetak, oznakaDana) + ' – ' + datum(kraj, oznakaDana);
              const opis =
                raspon +
                ', ' +
                km(planirano) +
                ' km planirano, ' +
                km(ostvareno) +
                ' km pretrčano';
              return (
                <li key={pocetak} title={opis}>
                  <span className="samo-citac">{opis}</span>
                  <span className="pr-par-stubova" aria-hidden="true">
                    <i style={{ height: (planirano / skala) * 100 + '%' }} />
                    <i style={{ height: (ostvareno / skala) * 100 + '%' }} />
                  </span>
                  <small aria-hidden="true">{dan}</small>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div className="pr-legenda">
        <span>Planirano</span>
        <span>Pretrčano</span>
      </div>
    </section>
  );
}

function PlanPregled({ plan, danas }: { plan: Plan; danas: string }) {
  const [izabraniDan, postaviDan] = useState(danas);
  const ponedeljak = pocetakNedelje(danas);
  const prikazanaNedelja = pocetakNedelje(izabraniDan);
  const poslednjiDan = addDays(prikazanaNedelja, 6);
  const prvaNedelja = pocetakNedelje(
    plan.pocetak < danas ? plan.pocetak : danas,
  );
  const zadnjaNedelja = pocetakNedelje(
    plan.datum_trke > danas ? plan.datum_trke : danas,
  );
  const treninzi = plan.treninzi;
  const treningDanas = treninzi.find((t) => t.datum === danas);
  const naredni = treninzi
    .filter((t) => t.zavrsen === 0 && t.datum > danas)
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .slice(0, 4);
  const nedeljni = uPeriodu(treninzi, prikazanaNedelja, poslednjiDan);
  const dani = Array.from({ length: 7 }, (_, i) =>
    addDays(prikazanaNedelja, i),
  );
  const izabraniTreninzi = nedeljni.filter((t) => t.datum === izabraniDan);
  const danaBezTreninga =
    7 -
    new Set(
      uPeriodu(treninzi, ponedeljak, addDays(ponedeljak, 6)).map(
        (t) => t.datum,
      ),
    ).size;
  const zavrseno = nedeljni.filter((t) => t.zavrsen === 1).length;
  const op = opterecenje(treninzi, danas);
  const ranije = opterecenje(treninzi, addDays(danas, -7));
  const doTrke = daysBetween(danas, plan.datum_trke);
  const raspored = planLink(plan.id);
  const naslovTrke = RACES[plan.distanca]?.label ?? km(plan.distanca) + ' km';

  function pomeriNedelju(pomeraj: number) {
    postaviDan(addDays(izabraniDan, pomeraj * 7));
  }

  return (
    <>
      <div className="pr-gornji-red">
        <section className="pr-danas">
          <Krugovi />
          <div className="pr-danas-vrh">
            <span>
              <Activity size={18} aria-hidden="true" /> Današnji trening
            </span>
            {treningDanas && (
              <span className="pr-status">
                {statusPregleda(treningDanas, danas)}
              </span>
            )}
          </div>
          <h2>{treningDanas?.tip ?? 'Dan za odmor'}</h2>
          {treningDanas ? (
            <StatistikaTreninga trening={treningDanas} />
          ) : (
            <p>U rasporedu nema treninga za danas.</p>
          )}
          <a
            className="dugme pr-glavna-akcija"
            href={
              treningDanas ? raspored + '&trening=' + treningDanas.id : raspored
            }
          >
            {treningDanas?.zavrsen === 0 ? 'Otvori trening' : 'Otvori raspored'}
            <ArrowRight size={18} aria-hidden="true" />
          </a>
        </section>
        <section className="pr-trka">
          <div className="pr-trka-vrh">
            <h2>{naslovTrke}</h2>
            <Flag size={25} aria-hidden="true" />
          </div>
          <div className="pr-trka-vreme">
            {doTrke > 0 ? (
              <>
                <strong>{doTrke}</strong>
                <span>{doTrke === 1 ? 'dan do trke' : 'dana do trke'}</span>
              </>
            ) : (
              <strong className="pr-trka-tekst">
                {doTrke === 0 ? 'Trka je danas' : 'Trka je prošla'}
              </strong>
            )}
          </div>
          <dl>
            <div>
              <dt>Datum trke</dt>
              <dd>{datum(plan.datum_trke)}</dd>
            </div>
            <div>
              <dt>Procena vremena</dt>
              <dd>{vreme(plan.tempo * plan.distanca)}</dd>
            </div>
            <div>
              <dt>Tempo</dt>
              <dd>{tempo(plan.tempo)} min/km</dd>
            </div>
          </dl>
          <div className="pr-trka-akcije">
            <a className="tekst-veza" href="/dan-trke">
              Dan trke <ArrowRight size={18} aria-hidden="true" />
            </a>
            <a className="tekst-veza" href="/dnevnik#trka">
              Lista za trku <ArrowRight size={18} aria-hidden="true" />
            </a>
          </div>
        </section>
      </div>

      <section className="pr-nedelja" aria-labelledby="pr-nedelja-naslov">
        <header className="pr-sekcija-naslov">
          <div>
            <h2 id="pr-nedelja-naslov">
              {ponedeljak === prikazanaNedelja
                ? 'Ova nedelja'
                : 'Pregled nedelje'}
            </h2>
            <p>
              {datum(prikazanaNedelja, oznakaDana)} –{' '}
              {datum(poslednjiDan, oznakaDana)} · Završeno {zavrseno} od{' '}
              {nedeljni.length} treninga
            </p>
          </div>
          <div className="pr-listanje">
            <button
              type="button"
              aria-label="Prethodna nedelja"
              disabled={prikazanaNedelja <= prvaNedelja}
              onClick={() => pomeriNedelju(-1)}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={izabraniDan === danas}
              onClick={() => postaviDan(danas)}
            >
              Danas
            </button>
            <button
              type="button"
              aria-label="Sledeća nedelja"
              disabled={prikazanaNedelja >= zadnjaNedelja}
              onClick={() => pomeriNedelju(1)}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="pr-dani" role="group" aria-label="Izaberi dan treninga">
          {dani.map((dan) => {
            const zapisi = nedeljni.filter((t) => t.datum === dan);
            const zapis = zapisi[0];
            const status =
              zapisi.length > 1
                ? zapisi.length + ' treninga'
                : zapis
                  ? statusPregleda(zapis, danas)
                  : 'Dan odmora';
            const Ikona = !zapis
              ? CircleMinus
              : zapis.zavrsen === 1
                ? Check
                : zapis.zavrsen === 2
                  ? CircleMinus
                  : Footprints;
            return (
              <button
                key={dan}
                type="button"
                aria-pressed={izabraniDan === dan}
                aria-current={dan === danas ? 'date' : undefined}
                aria-description={punDatum(dan) + ', ' + status}
                aria-controls="pr-izabrani-dan"
                onClick={() => postaviDan(dan)}
              >
                <span>{datum(dan, { weekday: 'short' })}</span>
                <strong>{Number(dan.slice(-2))}</strong>
                <span className="pr-dan-status">
                  <Ikona size={15} aria-hidden="true" />
                  {zapis
                    ? km(zapisi.reduce((zbir, t) => zbir + t.plan_km, 0)) +
                      ' km'
                    : 'Odmor'}
                </span>
              </button>
            );
          })}
        </div>
        <div
          className="pr-izabrani-dan"
          id="pr-izabrani-dan"
          aria-live="polite"
        >
          <div key={izabraniDan} className="pr-detalj">
            <p className="pr-detalj-datum">{punDatum(izabraniDan)}</p>
            {izabraniTreninzi.length ? (
              izabraniTreninzi.map((t) => (
                <div className="pr-detalj-red" key={t.id}>
                  <div>
                    <h3>{t.tip}</h3>
                    <p>
                      {statusPregleda(t, danas)} · {km(t.plan_km)} km ·{' '}
                      {t.trajanje} min
                      {t.zavrsen === 1 &&
                        t.stvarno_km != null &&
                        ' · Pretrčano ' + km(t.stvarno_km) + ' km'}
                    </p>
                  </div>
                  <a
                    className="tekst-veza"
                    href={raspored + '&trening=' + t.id}
                  >
                    Detalji treninga <ArrowRight size={17} aria-hidden="true" />
                  </a>
                </div>
              ))
            ) : (
              <div className="pr-detalj-red">
                <h3>Dan za odmor</h3>
                <a className="tekst-veza" href={raspored}>
                  Ceo raspored <ArrowRight size={17} aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="pr-donji-red">
        <Kilometraza plan={plan} ponedeljak={ponedeljak} />
        <section className="pr-sledeci">
          <header className="pr-sekcija-naslov">
            <h2>Sledeći treninzi</h2>
            <CalendarDays size={22} aria-hidden="true" />
          </header>
          {naredni.length ? (
            <ul>
              {naredni.map((t) => (
                <li key={t.id}>
                  <a href={raspored + '&trening=' + t.id}>
                    <span>
                      <small>
                        {datum(t.datum, { weekday: 'short', ...oznakaDana })}
                      </small>
                      <b>{t.tip}</b>
                    </span>
                    <strong>{km(t.plan_km)} km</strong>
                    <ChevronRight size={17} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nema predstojećih treninga.</p>
          )}
          {naredni[0] && (
            <Prognoza datum={naredni[0].datum} tip={naredni[0].tip} />
          )}
        </section>
      </div>

      <section className="pr-oporavak">
        <div>
          <h2>Opterećenje i oporavak</h2>
          <p>
            <strong>{danaBezTreninga}</strong> dana bez treninga ove nedelje
          </p>
        </div>
        <div>
          <strong className="pr-oporavak-vrednost">
            {op.unosa ? op.zbir.toLocaleString('sr-Latn-RS') : '—'}
          </strong>
          <p>Opterećenje u poslednjih 7 dana</p>
          {!!op.nedostaje && (
            <small>
              Ocena ili trajanje nedostaju za {op.nedostaje} treninga.
            </small>
          )}
          {!!(op.unosa && ranije.unosa) && (
            <small>
              Prethodnih 7 dana bilo je{' '}
              {ranije.zbir.toLocaleString('sr-Latn-RS')}.
            </small>
          )}
        </div>
        <a className="dugme-sporedno" href="/dnevnik#oporavak">
          Upiši oporavak <ArrowRight size={18} aria-hidden="true" />
        </a>
      </section>
    </>
  );
}

export function Pregled({ ime }: { ime: string }) {
  const { plan, planovi, setOdabran, ucitavanje, greska, ponovi } =
    usePlanPodaci();
  const danas = today();

  return (
    <div className="pr-pregled">
      <header className="pr-pozdrav">
        <div>
          <h1>Zdravo, {ime}.</h1>
          <p>
            <CalendarDays size={17} aria-hidden="true" />
            {punDatum(danas)}
          </p>
        </div>
        {planovi.length > 1 && (
          <label>
            Aktivan plan
            <select
              value={plan?.id ?? ''}
              onChange={(e) => setOdabran(Number(e.target.value))}
            >
              {planovi.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.ime}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>
      {ucitavanje ? (
        <p className="pr-cekanje" role="status">
          Učitavamo pregled treninga…
        </p>
      ) : greska ? (
        <div role="alert" className="greska">
          <p>{greska}</p>
          <button className="dugme-sporedno" onClick={ponovi}>
            Pokušaj ponovo
          </button>
        </div>
      ) : plan ? (
        <PlanPregled key={plan.id} plan={plan} danas={danas} />
      ) : (
        <section className="pr-prazno">
          <div className="pr-prazno-uvod">
            <Krugovi />
            <h2>Odredi cilj za sledeću trku</h2>
            <p>
              Izaberi distancu, datum i dane za trčanje. Dobijaš raspored prema
              svojoj formi i vremenu koje imaš.
            </p>
            <a className="dugme pr-glavna-akcija" href="/novi-plan">
              <Plus size={19} aria-hidden="true" /> Napravi plan
            </a>
          </div>
          <ul className="pr-prazno-stavke">
            <li>
              <Goal size={23} aria-hidden="true" />
              <span>
                <b>Cilj trke</b>
                <small>Distanca, datum i procena vremena.</small>
              </span>
            </li>
            <li>
              <CalendarDays size={23} aria-hidden="true" />
              <span>
                <b>Raspored treninga</b>
                <small>Trčanja, tempo i dani odmora.</small>
              </span>
            </li>
            <li>
              <TrendingUp size={23} aria-hidden="true" />
              <span>
                <b>Napredak</b>
                <small>Planirana i pretrčana kilometraža.</small>
              </span>
            </li>
          </ul>
        </section>
      )}
    </div>
  );
}
