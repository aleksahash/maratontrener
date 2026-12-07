import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Check, Flag, Plus, Trash2 } from 'lucide-react';
import type {
  Dnevnik as PodaciDnevnika,
  Oporavak,
} from '../../shared/contracts.js';
import { addDays, today } from '../../shared/logic.js';
import {
  opterecenje,
  uPeriodu,
  zbirKilometara,
} from '../../shared/napredak.js';
import { api, km, message, planLink } from '../api.js';
import { datum, tempo, usePlanPodaci } from './podaci.js';

const zadaci = [
  'Preuzmi startni broj',
  'Proveri vreme i mesto starta',
  'Pripremi isprobanu obuću i opremu',
  'Proveri stanice za okrepu',
];
const opcije = [
  ['istorija', 'Istorija treninga'],
  ['oporavak', 'Oporavak i napor'],
  ['trka', 'Priprema za trku'],
] as const;
type Kartica = (typeof opcije)[number][0];
const aktivnaKartica = () =>
  opcije.find(([id]) => '#' + id === location.hash)?.[0] ?? 'istorija';

export function Dnevnik() {
  const planPodaci = usePlanPodaci();
  const [kartica, setKartica] = useState<Kartica>(aktivnaKartica);
  const [dnevnik, setDnevnik] = useState<PodaciDnevnika>();
  const [greska, setGreska] = useState('');
  const [pokusaj, setPokusaj] = useState(0);
  const [obrada, setObrada] = useState(false);
  const [potvrda, setPotvrda] = useState('');
  const [period, setPeriod] = useState('mesec');
  const danas = today();
  const treninzi = planPodaci.plan?.treninzi ?? [];
  const od =
    period === 'nedelja'
      ? addDays(danas, -6)
      : period === 'mesec'
        ? danas.slice(0, 7) + '-01'
        : '1900-01-01';
  const istorija = uPeriodu(treninzi, od, danas)
    .filter((t) => t.zavrsen !== 0 || t.datum < danas)
    .toReversed();
  const sumarno = zbirKilometara(treninzi, od, danas);
  const op = opterecenje(treninzi, danas);
  const pre = opterecenje(treninzi, addDays(danas, -7));
  const poslednji = dnevnik?.oporavak.find((unos) => unos.datum === danas);

  useEffect(() => {
    let aktivan = true;
    void api<PodaciDnevnika>('/api/dnevnik')
      .then((podaci) => {
        if (aktivan) setDnevnik(podaci);
      })
      .catch((error) => {
        if (aktivan) setGreska(message(error));
      });
    return () => {
      aktivan = false;
    };
  }, [pokusaj]);

  useEffect(() => {
    const promena = () => {
      setKartica(aktivnaKartica());
      setPotvrda('');
    };
    window.addEventListener('hashchange', promena);
    return () => window.removeEventListener('hashchange', promena);
  }, []);

  async function upisi(url: string, podaci: object) {
    setObrada(true);
    setPotvrda('');
    setGreska('');
    try {
      setDnevnik(
        await api<PodaciDnevnika>('/api/dnevnik/' + url, 'PUT', podaci),
      );
      setPotvrda('Promena je sačuvana.');
      return true;
    } catch (error) {
      setGreska(message(error));
      return false;
    } finally {
      setObrada(false);
    }
  }

  function sacuvajOporavak(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const forma = new FormData(event.currentTarget);
    const unos: Oporavak = {
      datum: String(forma.get('datum')),
      san: Number(forma.get('san')),
      zamor: Number(forma.get('zamor')),
      osecaj: Number(forma.get('osecaj')),
    };
    void upisi('oporavak', unos);
  }

  async function dodaj(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const forma = event.currentTarget;
    const naziv = String(new FormData(forma).get('stavka')).trim();
    if (!naziv) return;
    if (
      naziv.startsWith('✓ ') ||
      zadaci.includes(naziv) ||
      dnevnik?.listaTrke.some((s) => s === naziv || s === '✓ ' + naziv)
    ) {
      setGreska(
        'Unesi različit naziv stavke, bez oznake za potvrdu na početku.',
      );
      return;
    }
    if (
      await upisi('lista-trke', {
        listaTrke: [...(dnevnik?.listaTrke ?? []), naziv],
      })
    )
      forma.reset();
  }

  return (
    <div className="dnevnik">
      <header className="radni-naslov">
        <div>
          <h1>Dnevnik</h1>
          <p>Rezultati, oporavak i priprema za trku.</p>
        </div>
        {planPodaci.planovi.length > 1 && (
          <label>
            Aktivan plan
            <select
              value={planPodaci.plan?.id ?? ''}
              onChange={(e) => planPodaci.setOdabran(Number(e.target.value))}
            >
              {planPodaci.planovi.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.ime}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>
      <nav className="dnevnik-kartice" aria-label="Odeljci dnevnika">
        {opcije.map(([id, naziv]) => (
          <a
            key={id}
            href={'#' + id}
            aria-current={kartica === id ? 'location' : undefined}
          >
            {naziv}
          </a>
        ))}
      </nav>
      {greska && kartica !== 'istorija' && (
        <div role="alert" className="greska">
          <p>{greska}</p>
          {!dnevnik && (
            <button
              className="dugme-sporedno"
              onClick={() => {
                setGreska('');
                setPokusaj(pokusaj + 1);
              }}
            >
              Pokušaj ponovo
            </button>
          )}
        </div>
      )}
      {potvrda && <p role="status">{potvrda}</p>}
      {kartica === 'istorija' && (
        <section className="dnevnik-blok" aria-labelledby="istorija-naslov">
          <div className="radni-naslov">
            <h2 id="istorija-naslov">Istorija treninga</h2>
            <label>
              Period
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              >
                <option value="nedelja">Poslednjih 7 dana</option>
                <option value="mesec">Ovaj mesec</option>
                <option value="sve">Svi treninzi</option>
              </select>
            </label>
          </div>
          {planPodaci.ucitavanje ? (
            <p role="status">Učitavamo istoriju…</p>
          ) : planPodaci.greska ? (
            <div role="alert">
              <p>{planPodaci.greska}</p>
              <button className="dugme-sporedno" onClick={planPodaci.ponovi}>
                Pokušaj ponovo
              </button>
            </div>
          ) : (
            <>
              <div className="metrike-red">
                <span>
                  <b>{km(sumarno.ostvareno)}</b> od {km(sumarno.planirano)} km
                </span>
                <span>
                  <b>{sumarno.zavrseno}</b> završenih treninga
                </span>
              </div>
              {istorija.length ? (
                <div className="tabela-pomeranje">
                  <table>
                    <thead>
                      <tr>
                        <th>Trening</th>
                        <th>Status</th>
                        <th>Plan</th>
                        <th>Rezultat</th>
                        <th>Tempo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {istorija.map((t) => (
                        <tr key={t.id}>
                          <th scope="row">
                            {t.tip}
                            <small>{datum(t.datum)}</small>
                          </th>
                          <td>
                            {t.zavrsen === 1
                              ? 'Završen'
                              : t.zavrsen === 2
                                ? 'Propušten'
                                : 'Bez unosa'}
                          </td>
                          <td>{km(t.plan_km)} km</td>
                          <td>
                            {t.stvarno_km === null
                              ? '—'
                              : km(t.stvarno_km) + ' km'}
                            {t.stvarno_min !== null && (
                              <small>{km(t.stvarno_min)} min</small>
                            )}
                          </td>
                          <td>
                            {t.stvarno_min && t.stvarno_km
                              ? tempo(t.stvarno_min / t.stvarno_km) + ' min/km'
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>Nema evidentiranih treninga u ovom periodu.</p>
              )}
              <a
                className="tekst-veza"
                href={
                  planPodaci.plan ? planLink(planPodaci.plan.id) : '/novi-plan'
                }
              >
                {planPodaci.plan ? 'Otvori raspored' : 'Napravi plan'}
                <ArrowRight size={17} />
              </a>
            </>
          )}
        </section>
      )}
      {kartica === 'oporavak' && (
        <div className="dnevnik-mreza">
          <section className="dnevnik-blok">
            <h2>Evidencija oporavka</h2>
            {!dnevnik ? (
              !greska && <p role="status">Učitavamo unose…</p>
            ) : (
              <>
                <form className="niz-polja" onSubmit={sacuvajOporavak}>
                  <label>
                    Datum
                    <input
                      type="date"
                      name="datum"
                      defaultValue={danas}
                      max={danas}
                      required
                    />
                  </label>
                  <label>
                    Sati sna
                    <input
                      type="number"
                      name="san"
                      step="0.5"
                      min="0"
                      max="24"
                      defaultValue={poslednji?.san}
                      required
                    />
                  </label>
                  <label>
                    Zamor (1 blag, 10 jak)
                    <input
                      type="number"
                      name="zamor"
                      min="1"
                      max="10"
                      defaultValue={poslednji?.zamor}
                      required
                    />
                  </label>
                  <label>
                    Osećaj oporavljenosti (1 nizak, 10 visok)
                    <input
                      type="number"
                      name="osecaj"
                      min="1"
                      max="10"
                      defaultValue={poslednji?.osecaj}
                      required
                    />
                  </label>
                  <button className="dugme" disabled={obrada}>
                    Sačuvaj unos
                  </button>
                </form>
                <h3>Poslednji unosi</h3>
                {dnevnik.oporavak.length ? (
                  <div className="tabela-pomeranje">
                    <table>
                      <thead>
                        <tr>
                          <th>Datum</th>
                          <th>San</th>
                          <th>Zamor</th>
                          <th>Oporavak</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dnevnik.oporavak
                          .toSorted((a, b) => b.datum.localeCompare(a.datum))
                          .slice(0, 14)
                          .map((unos) => (
                            <tr key={unos.datum}>
                              <th scope="row">{datum(unos.datum)}</th>
                              <td>{km(unos.san)} h</td>
                              <td>{unos.zamor}/10</td>
                              <td>{unos.osecaj}/10</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p>Još nema sačuvanih unosa.</p>
                )}
              </>
            )}
          </section>
          <section className="dnevnik-blok">
            <h2>Opterećenje</h2>
            <p>
              Opterećenje se računa množenjem stvarnog trajanja treninga i tvoje
              ocene napora.
            </p>
            <dl className="opterecenje-iznosi">
              <div>
                <dt>Poslednjih 7 dana</dt>
                <dd>{op.unosa ? km(op.zbir) : '—'}</dd>
              </div>
              <div>
                <dt>Prethodnih 7 dana</dt>
                <dd>{pre.unosa ? km(pre.zbir) : '—'}</dd>
              </div>
            </dl>
            {!!op.nedostaje && (
              <p>
                Trajanje ili napor nedostaju za {op.nedostaje} završenih
                treninga.
              </p>
            )}
            {pre.unosa > 0 &&
              op.unosa > 0 &&
              pre.zbir > 0 &&
              op.zbir > pre.zbir * 1.3 && (
                <p className="greska">
                  Zabeleženo opterećenje je više od prethodne nedelje. Proveri
                  oporavak pre sledećeg zahtevnog treninga.
                </p>
              )}
            <a
              className="tekst-veza"
              href={
                planPodaci.plan ? planLink(planPodaci.plan.id) : '/novi-plan'
              }
            >
              Otvori plan treninga <ArrowRight size={17} />
            </a>
          </section>
        </div>
      )}
      {kartica === 'trka' && (
        <section className="dnevnik-blok trka-lista">
          <Flag size={26} aria-hidden="true" />
          <h2>Lista za dan trke</h2>
          <p>Označi korake koje si završio.</p>
          {!dnevnik ? (
            !greska && <p role="status">Učitavamo listu…</p>
          ) : (
            <>
              {[
                ...new Set([
                  ...zadaci,
                  ...dnevnik.listaTrke.map((s) =>
                    s.startsWith('✓ ') ? s.slice(2) : s,
                  ),
                ]),
              ].map((zadatak) => {
                const gotovo = dnevnik.listaTrke.includes('✓ ' + zadatak);
                const ostalo = dnevnik.listaTrke.filter(
                  (s) => s !== zadatak && s !== '✓ ' + zadatak,
                );
                return (
                  <div className="trka-red" key={zadatak}>
                    <button
                      type="button"
                      aria-pressed={gotovo}
                      disabled={obrada}
                      onClick={() =>
                        void upisi('lista-trke', {
                          listaTrke:
                            gotovo && zadaci.includes(zadatak)
                              ? ostalo
                              : [...ostalo, gotovo ? zadatak : '✓ ' + zadatak],
                        })
                      }
                    >
                      <span>{gotovo && <Check size={16} />}</span>
                      {zadatak}
                    </button>
                    {!zadaci.includes(zadatak) && (
                      <button
                        className="ikona-dugme"
                        type="button"
                        aria-label={'Ukloni stavku ' + zadatak}
                        disabled={obrada}
                        onClick={() =>
                          void upisi('lista-trke', { listaTrke: ostalo })
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    )}
                  </div>
                );
              })}
              <form className="dodaj-stavku" onSubmit={dodaj}>
                <label>
                  Dodaj svoju stavku
                  <input name="stavka" required maxLength={98} />
                </label>
                <button className="dugme-sporedno" disabled={obrada}>
                  <Plus size={18} /> Dodaj
                </button>
              </form>
              <a className="tekst-veza" href="/tempo">
                Isplaniraj tempo i okrepu <ArrowRight size={17} />
              </a>
            </>
          )}
        </section>
      )}
    </div>
  );
}
