import { useEffect, useState } from 'react';
import { ArrowRight, Check, Clock3, Flag } from 'lucide-react';
import type { Dnevnik as PodaciDnevnika } from '../../shared/contracts.js';
import { daysBetween, RACES, today } from '../../shared/logic.js';
import {
  napraviProlaze,
  rasporedOkrepe,
  vremeIzSekundi,
} from '../../shared/trkacki-alati.js';
import { api, message } from '../api.js';
import { datum, tempo, usePlanPodaci, vreme } from './podaci.js';
import { stavkePripremeZaTrku } from './trka.js';
import './dan-trke.css';

function vremeNaTrci(pocetak: string, minuti: number) {
  if (!/^\d{2}:\d{2}$/.test(pocetak)) return '—';
  const [sati, minute] = pocetak.split(':').map(Number);
  const ukupno = (sati * 60 + minute + minuti) % (24 * 60);
  return (
    String(Math.floor(ukupno / 60)).padStart(2, '0') +
    ':' +
    String(ukupno % 60).padStart(2, '0')
  );
}

function nazivDanaDoTrke(dana: number) {
  if (dana === 0) return 'Trka je danas';
  if (dana < 0) return 'Trka je prošla';
  const jedinice = dana % 10;
  const desetice = dana % 100;
  const rec = jedinice === 1 && desetice !== 11 ? 'dan' : 'dana';
  return `${dana} ${rec} do trke`;
}

const tekstVremenaTrke = (datumTrke: string) => {
  const tekst = datum(datumTrke, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return tekst.charAt(0).toLocaleUpperCase('sr-Latn-RS') + tekst.slice(1);
};

function statusStavke(stavka: string) {
  return stavka.startsWith('✓ ') ? stavka.slice(2) : stavka;
}

export function DanTrke() {
  const planPodaci = usePlanPodaci();
  const [dnevnik, setDnevnik] = useState<PodaciDnevnika>();
  const [greskaDnevnika, setGreskaDnevnika] = useState('');
  const [greskaListe, setGreskaListe] = useState('');
  const [potvrda, setPotvrda] = useState('');
  const [obrada, setObrada] = useState(false);
  const [pokusaj, setPokusaj] = useState(0);
  const [vremeStarta, setVremeStarta] = useState('09:00');
  const danas = today();
  const plan = planPodaci.plan;
  const doTrke = plan ? daysBetween(danas, plan.datum_trke) : 0;
  const ukupnoSekundi = plan
    ? Math.round(plan.tempo * 60 * plan.distanca)
    : 0;
  const ukupnoMinuta = Math.ceil(ukupnoSekundi / 60);
  const nazivTrke = plan
    ? (RACES[plan.distanca]?.label ??
      plan.distanca.toLocaleString('sr-Latn-RS', {
        maximumFractionDigits: 1,
      }) +
        ' km')
    : '';
  const distancaTekst = plan
    ? plan.distanca.toLocaleString('sr-Latn-RS', {
        maximumFractionDigits: 1,
      }) + ' km'
    : '';
  const prolazi = plan
    ? napraviProlaze(plan.distanca, ukupnoSekundi, 'ravnomeran').filter(
        (prolaz, indeks, svi) =>
          prolaz.kilometar % 5 === 0 || indeks === svi.length - 1,
      )
    : [];
  const raspored =
    dnevnik && plan
      ? rasporedOkrepe({
          ...dnevnik.okrepa,
          trajanje: Math.max(1, ukupnoMinuta),
        })
      : [];
  const stavkeListe = [
    ...new Set([
      ...stavkePripremeZaTrku,
      ...(dnevnik?.listaTrke ?? []).map(statusStavke),
    ]),
  ];

  useEffect(() => {
    let aktivan = true;
    setGreskaDnevnika('');
    void api<PodaciDnevnika>('/api/dnevnik')
      .then((podaci) => {
        if (aktivan) setDnevnik(podaci);
      })
      .catch((error) => {
        if (aktivan) setGreskaDnevnika(message(error));
      });
    return () => {
      aktivan = false;
    };
  }, [pokusaj]);

  async function oznaciStavku(stavka: string, gotovo: boolean) {
    if (!dnevnik || obrada) return;
    setObrada(true);
    setGreskaListe('');
    setPotvrda('');
    const ostalo = dnevnik.listaTrke.filter(
      (red) => red !== stavka && red !== '✓ ' + stavka,
    );
    try {
      setDnevnik(
        await api<PodaciDnevnika>('/api/dnevnik/lista-trke', 'PUT', {
          listaTrke: gotovo ? [...ostalo, '✓ ' + stavka] : ostalo,
        }),
      );
      setPotvrda('Lista je sačuvana.');
    } catch (error) {
      setGreskaListe(message(error));
    } finally {
      setObrada(false);
    }
  }

  function ponoviUcitavanje() {
    planPodaci.ponovi();
    setPokusaj((trenutni) => trenutni + 1);
  }

  return (
    <div className="dan-trke">
      <header className="radni-naslov dt-zaglavlje">
        <div>
          <h1>Dan trke</h1>
          <p>Prolazi, podsetnici i lista pripreme na jednom mestu.</p>
        </div>
        {planPodaci.planovi.length > 1 && (
          <label>
            Aktivni plan
            <select
              value={plan?.id ?? ''}
              onChange={(event) =>
                planPodaci.setOdabran(Number(event.target.value))
              }
            >
              {planPodaci.planovi.map((stavka) => (
                <option key={stavka.id} value={stavka.id}>
                  {stavka.ime} · {stavka.distanca} km
                </option>
              ))}
            </select>
          </label>
        )}
      </header>

      {(planPodaci.greska || greskaDnevnika) && (
        <div className="greska" role="alert">
          <p>{planPodaci.greska || greskaDnevnika}</p>
          <button className="tekst-dugme" onClick={ponoviUcitavanje}>
            Pokušaj ponovo
          </button>
        </div>
      )}

      {planPodaci.ucitavanje ? (
        <p className="dt-status" role="status">
          Učitavamo podatke o trci…
        </p>
      ) : !plan ? (
        <section className="dt-prazno prazno">
          <Flag size={28} aria-hidden="true" />
          <h2>Još nemaš plan trke</h2>
          <p>
            Napravi plan da bi ovde imao prolaze, procenu ciljnog vremena i
            pripremu za start.
          </p>
          <a className="dugme" href="/novi-plan">
            Napravi plan <ArrowRight size={18} aria-hidden="true" />
          </a>
        </section>
      ) : (
        <>
          <section className="dt-trka" aria-labelledby="dt-naziv-trke">
            <div className="dt-trka-vrh">
              <div>
                <h2 id="dt-naziv-trke">{nazivTrke}</h2>
                <p>
                  {tekstVremenaTrke(plan.datum_trke)} ·{' '}
                  {nazivDanaDoTrke(doTrke)}
                </p>
              </div>
              <label>
                Vreme starta
                <input
                  type="time"
                  value={vremeStarta}
                  onChange={(event) => setVremeStarta(event.target.value)}
                />
              </label>
            </div>
            <dl className="dt-podaci">
              <div>
                <dt>Distanca</dt>
                <dd>{distancaTekst}</dd>
              </div>
              <div>
                <dt>Procena ciljnog vremena</dt>
                <dd>{vreme(plan.tempo * plan.distanca)}</dd>
              </div>
              <div>
                <dt>Prosečan tempo</dt>
                <dd>{tempo(plan.tempo)} min/km</dd>
              </div>
              <div>
                <dt>Očekivani cilj</dt>
                <dd>{vremeNaTrci(vremeStarta, ukupnoMinuta)}</dd>
              </div>
            </dl>
          </section>

          <div className="dt-mreza">
            <section className="dt-blok" aria-labelledby="dt-podsetnici">
              <header className="dt-blok-vrh">
                <div>
                  <h2 id="dt-podsetnici">Podsetnici za unos</h2>
                  <p>Prema sačuvanom planu tečnosti i energije.</p>
                </div>
                <Clock3 size={22} aria-hidden="true" />
              </header>
              {dnevnik ? (
                raspored.length ? (
                  <ol className="dt-raspored">
                    {raspored.map((stavka) => {
                      const naziv =
                        stavka.tecnost && stavka.energija
                          ? 'Tečnost i energija'
                          : stavka.tecnost
                            ? 'Tečnost'
                            : 'Energija';
                      const naSatu = vremeNaTrci(vremeStarta, stavka.minut);
                      return (
                        <li key={stavka.minut}>
                          <time dateTime={naSatu}>{naSatu}</time>
                          <span>{naziv}</span>
                          <small>+{stavka.minut} min</small>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="dt-nema-podataka">
                    U sačuvanom planu nema podsetnika za ovu procenu trajanja.
                  </p>
                )
              ) : (
                <p className="dt-nema-podataka" role="status">
                  Učitavamo plan unosa…
                </p>
              )}
              <a className="tekst-veza" href="/tempo?alat=okrepa">
                Izmeni plan unosa <ArrowRight size={17} aria-hidden="true" />
              </a>
            </section>

            <section className="dt-blok" aria-labelledby="dt-prolazi">
              <header className="dt-blok-vrh">
                <div>
                  <h2 id="dt-prolazi">Prolazi na svakih 5 km</h2>
                  <p>Vremena su izračunata ravnomernim tempom iz plana.</p>
                </div>
                <Flag size={22} aria-hidden="true" />
              </header>
              <div
                className="dt-tabela-okvir"
                role="region"
                aria-label="Prolazna vremena"
                tabIndex={0}
              >
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Prolaz</th>
                      <th scope="col">Od starta</th>
                      <th scope="col">Na satu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prolazi.map((prolaz, indeks) => {
                      const cilj = indeks === prolazi.length - 1;
                      const oznaka = cilj
                        ? 'Cilj · ' + distancaTekst
                        : prolaz.kilometar + ' km';
                      const vremeNaSatu = vremeNaTrci(
                        vremeStarta,
                        Math.round(prolaz.prolaz / 60),
                      );
                      return (
                        <tr key={prolaz.kilometar}>
                          <th scope="row">{oznaka}</th>
                          <td>{vremeIzSekundi(prolaz.prolaz)}</td>
                          <td>
                            <time dateTime={vremeNaSatu}>{vremeNaSatu}</time>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="dt-napomena">
                Procena nije garancija rezultata; uskladi tempo sa uslovima i
                osećajem tokom trke.
              </p>
            </section>

            <section
              className="dt-blok dt-lista"
              aria-labelledby="dt-lista-naslov"
              aria-busy={obrada}
            >
              <header className="dt-blok-vrh">
                <div>
                  <h2 id="dt-lista-naslov">Lista za dan trke</h2>
                  <p>Označi šta je spremno. Lista se čuva i u Dnevniku.</p>
                </div>
                <Flag size={22} aria-hidden="true" />
              </header>
              {potvrda && (
                <p className="dt-potvrda" role="status">
                  {potvrda}
                </p>
              )}
              {greskaListe && (
                <p className="greska" role="alert">
                  {greskaListe}
                </p>
              )}
              {dnevnik ? (
                <ul className="dt-stavke">
                  {stavkeListe.map((stavka) => {
                    const gotovo = dnevnik.listaTrke.includes('✓ ' + stavka);
                    return (
                      <li key={stavka}>
                        <button
                          type="button"
                          aria-pressed={gotovo}
                          disabled={obrada}
                          onClick={() =>
                            void oznaciStavku(stavka, !gotovo)
                          }
                        >
                          <span>{gotovo && <Check size={16} />}</span>
                          {stavka}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="dt-nema-podataka" role="status">
                  Učitavamo tvoju listu…
                </p>
              )}
              <a className="tekst-veza" href="/dnevnik#trka">
                Otvori listu u Dnevniku{' '}
                <ArrowRight size={17} aria-hidden="true" />
              </a>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
