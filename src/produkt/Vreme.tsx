import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CloudRain,
  CloudSun,
  Compass,
  Droplets,
  MapPin,
  Search,
  Sun,
  Sunrise,
  Sunset,
  Wind,
} from 'lucide-react';
import type { PrognozaPodaci, SatnaPrognoza } from '../../shared/vreme.js';
import {
  najboljiTermin,
  oceniUslove,
  opisVremena,
} from '../../shared/vreme.js';
import {
  pretraziMesta,
  sacuvajMesto,
  sacuvanoMesto,
  ucitajVreme,
  type Mesto,
} from './vreme-api.js';
import { usePlanPodaci } from './podaci.js';
import './vreme.css';

const dan = new Intl.DateTimeFormat('sr-Latn-RS', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});
const kratakDan = new Intl.DateTimeFormat('sr-Latn-RS', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const broj = (vrednost: number | null, jedinica: string) =>
  vrednost === null ? '—' : Math.round(vrednost) + jedinica;
const datum = (vrednost: string, format: Intl.DateTimeFormat) =>
  format.format(new Date(vrednost + 'T12:00:00Z'));

function oznaka(nivo: 'dobro' | 'oprez' | 'unutra') {
  return nivo === 'dobro'
    ? 'Pogodno za trčanje napolju'
    : nivo === 'oprez'
      ? 'Trči uz oprez'
      : 'Razmotri trening u zatvorenom';
}

function Sati({
  sati,
  izabrani,
  tip,
  sada,
}: {
  sati: SatnaPrognoza[];
  izabrani: string;
  tip?: string;
  sada: string;
}) {
  const dostupni = sati.filter((sat) => sat.vreme.slice(0, 10) === izabrani);
  const prikazani =
    izabrani === sati[0]?.vreme.slice(0, 10)
      ? dostupni.filter((sat) => sat.vreme >= sada.slice(0, 13)).slice(0, 12)
      : dostupni.filter(
          (sat) =>
            Number(sat.vreme.slice(11, 13)) >= 5 &&
            Number(sat.vreme.slice(11, 13)) <= 22,
        );
  return (
    <section className="vr-sati" aria-labelledby="vr-sati-naslov">
      <div className="vr-naslov-red">
        <div>
          <h2 id="vr-sati-naslov">Po satima</h2>
          <p>{datum(izabrani, dan)}</p>
        </div>
        <span>Pomeri tabelu udesno za ostale podatke.</span>
      </div>
      <div
        className="vr-sati-pomeranje"
        role="region"
        aria-label="Satna prognoza, pomeraj tabelu"
        tabIndex={0}
      >
        <table>
          <thead>
            <tr>
              <th scope="col">Vreme</th>
              <th scope="col">Uslovi</th>
              <th scope="col">Temperatura</th>
              <th scope="col">Kiša</th>
              <th scope="col">Vetar</th>
              <th scope="col">Za trčanje</th>
            </tr>
          </thead>
          <tbody>
            {prikazani.map((sat) => {
              const procena = oceniUslove(sat, tip);
              return (
                <tr key={sat.vreme}>
                  <th scope="row">{sat.vreme.slice(11, 16)}</th>
                  <td>{opisVremena(sat.kod ?? -1)}</td>
                  <td>{broj(sat.temperatura, ' °C')}</td>
                  <td>
                    {broj(sat.verovatnoca, '%')} · {broj(sat.padavine, ' mm')}
                  </td>
                  <td>{broj(sat.vetar, ' km/h')}</td>
                  <td>
                    <span
                      className={'vr-oznaka ' + procena.nivo}
                      title={procena.razlog}
                    >
                      {oznaka(procena.nivo)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!prikazani.length && <p>Za izabrani dan još nema satne prognoze.</p>}
    </section>
  );
}

export function Vreme() {
  const [mesto, postaviMesto] = useState(sacuvanoMesto);
  const [upit, postaviUpit] = useState('');
  const [predlozi, postaviPredloge] = useState<Mesto[]>([]);
  const [pretraga, postaviPretragu] = useState(false);
  const [greskaPretrage, postaviGreskuPretrage] = useState('');
  const [prognoza, postaviPrognozu] = useState<PrognozaPodaci>();
  const [greska, postaviGresku] = useState('');
  const [ucitavanje, postaviUcitavanje] = useState(true);
  const [pokusaj, ponovi] = useState(0);
  const [izabrani, postaviIzabrani] = useState('');
  const planPodaci = usePlanPodaci();

  useEffect(() => {
    const kontroler = new AbortController();
    postaviUcitavanje(true);
    postaviGresku('');
    void ucitajVreme(mesto, kontroler.signal)
      .then((podaci) => {
        if (kontroler.signal.aborted) return;
        postaviPrognozu(podaci);
        postaviIzabrani((prethodni) =>
          podaci.dani.some((stavka) => stavka.datum === prethodni)
            ? prethodni
            : (podaci.dani[0]?.datum ?? ''),
        );
      })
      .catch(() => {
        if (!kontroler.signal.aborted)
          postaviGresku(
            'Prognoza trenutno nije dostupna. Proveri vezu i pokušaj ponovo.',
          );
      })
      .finally(() => {
        if (!kontroler.signal.aborted) postaviUcitavanje(false);
      });
    return () => kontroler.abort();
  }, [mesto, pokusaj]);

  async function trazi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const naziv = upit.trim();
    if (naziv.length < 2) {
      postaviGreskuPretrage('Unesi najmanje dva slova.');
      return;
    }
    const kontroler = new AbortController();
    postaviPretragu(true);
    postaviGreskuPretrage('');
    postaviPredloge([]);
    try {
      const mesta = await pretraziMesta(naziv, kontroler.signal);
      postaviPredloge(mesta);
      if (!mesta.length)
        postaviGreskuPretrage('Nema rezultata. Probaj drugi naziv mesta.');
    } catch {
      postaviGreskuPretrage('Pretraga mesta nije dostupna. Pokušaj ponovo.');
    } finally {
      postaviPretragu(false);
    }
  }

  function izaberiMesto(novo: Mesto) {
    postaviMesto(novo);
    postaviPredloge([]);
    postaviUpit('');
    postaviPrognozu(undefined);
    sacuvajMesto(novo);
  }

  const dnevna = prognoza?.dani.find((stavka) => stavka.datum === izabrani);
  const satni =
    prognoza?.sati.filter((sat) => sat.vreme.slice(0, 10) === izabrani) ?? [];
  const prvi =
    satni.find((sat) => sat.vreme >= (prognoza?.trenutno.vreme ?? '')) ??
    satni[0];
  const uslovi =
    izabrani === prognoza?.trenutno.vreme.slice(0, 10)
      ? prognoza.trenutno
      : prvi;
  const procena =
    uslovi &&
    oceniUslove(
      uslovi,
      planPodaci.plan?.treninzi.find((t) => t.datum === izabrani)?.tip,
    );
  const treninzi =
    planPodaci.plan?.treninzi.filter(
      (t) => t.datum === izabrani && t.plan_km > 0,
    ) ?? [];
  const bolji = najboljiTermin(
    satni.filter((sat) => sat.vreme >= (prognoza?.trenutno.vreme ?? '')),
    treninzi[0]?.tip,
  );

  return (
    <div className="vr-strana">
      <header className="vr-zaglavlje">
        <div>
          <h1>Vreme za trčanje</h1>
          <p>
            Izaberi mesto i proveri kada su uslovi povoljniji za tvoj trening.
          </p>
        </div>
        <div className="vr-mesto">
          <span>
            <MapPin size={18} aria-hidden="true" /> {mesto.ime}
            {mesto.oblast ? ', ' + mesto.oblast : ''}
          </span>
          <form onSubmit={trazi} role="search">
            <label className="samo-citac" htmlFor="vr-upit">
              Pretraži mesto za trening
            </label>
            <input
              id="vr-upit"
              value={upit}
              onChange={(event) => postaviUpit(event.target.value)}
              placeholder="Drugo mesto"
            />
            <button
              type="submit"
              className="dugme-sporedno"
              disabled={pretraga}
            >
              <Search size={17} aria-hidden="true" />{' '}
              {pretraga ? 'Tražim…' : 'Pronađi'}
            </button>
          </form>
          {greskaPretrage && <p role="alert">{greskaPretrage}</p>}
          {!!predlozi.length && (
            <ul className="vr-mesta" aria-label="Pronađena mesta">
              {predlozi.map((predlog) => (
                <li key={predlog.ime + predlog.sirina + predlog.duzina}>
                  <button type="button" onClick={() => izaberiMesto(predlog)}>
                    {predlog.ime}
                    {predlog.oblast ? ', ' + predlog.oblast : ''}
                    {predlog.drzava ? ', ' + predlog.drzava : ''}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>
      {ucitavanje && (
        <div className="vr-stanje" role="status">
          Učitavamo prognozu za {mesto.ime}…
        </div>
      )}
      {greska && (
        <div className="vr-stanje" role="alert">
          <p>{greska}</p>
          <button
            type="button"
            className="dugme"
            onClick={() => ponovi((broj) => broj + 1)}
          >
            Pokušaj ponovo
          </button>
        </div>
      )}
      {!ucitavanje && !greska && prognoza && dnevna && (
        <>
          <div className="vr-gornji-red">
            <section
              className="vr-trenutno"
              aria-labelledby="vr-trenutno-naslov"
            >
              <div className="vr-krug" aria-hidden="true" />
              <div className="vr-trenutno-naslov">
                <CloudSun size={23} aria-hidden="true" />
                <h2 id="vr-trenutno-naslov">Trenutno u mestu {mesto.ime}</h2>
              </div>
              <strong className="vr-temperatura">
                {broj(prognoza.trenutno.temperatura, '°')}
              </strong>
              <p>
                {opisVremena(prognoza.trenutno.kod ?? -1)} · Osećaj{' '}
                {broj(prognoza.trenutno.osecaj, ' °C')}
              </p>
              <dl>
                <div>
                  <dt>
                    <Droplets size={16} /> Vlažnost
                  </dt>
                  <dd>{broj(prognoza.trenutno.vlaznost, '%')}</dd>
                </div>
                <div>
                  <dt>
                    <Wind size={16} /> Vetar
                  </dt>
                  <dd>{broj(prognoza.trenutno.vetar, ' km/h')}</dd>
                </div>
                <div>
                  <dt>
                    <CloudRain size={16} /> Padavine
                  </dt>
                  <dd>{broj(prognoza.trenutno.padavine, ' mm')}</dd>
                </div>
              </dl>
            </section>
            <section
              className={'vr-savet ' + (procena?.nivo ?? 'dobro')}
              aria-labelledby="vr-savet-naslov"
            >
              <div className="vr-savet-ikona">
                {procena?.nivo === 'unutra' ? (
                  <CloudRain size={26} aria-hidden="true" />
                ) : (
                  <CloudSun size={26} aria-hidden="true" />
                )}
              </div>
              <h2 id="vr-savet-naslov">
                {procena ? oznaka(procena.nivo) : 'Proveri uslove'}
              </h2>
              <p>
                {procena?.razlog ??
                  'Za ovaj termin nema dovoljno podataka za preporuku.'}
              </p>
              {procena?.nivo !== 'dobro' &&
                bolji &&
                bolji.vreme !== uslovi?.vreme && (
                  <p className="vr-bolji">
                    Povoljniji termin:{' '}
                    <strong>{bolji.vreme.slice(11, 16)}</strong>.{' '}
                    {oceniUslove(bolji, treninzi[0]?.tip).razlog}
                  </p>
                )}
              {treninzi.length > 0 && (
                <div className="vr-plan-veza">
                  <span>{treninzi.map((t) => t.tip).join(', ')}</span>
                  <a href="/moj-plan">
                    Otvori plan <ArrowRight size={17} />
                  </a>
                </div>
              )}
              <small>
                Procena je zasnovana na prognozi, nije garancija bezbednosti
                niti zvanično upozorenje.
              </small>
            </section>
          </div>
          <section className="vr-dani" aria-labelledby="vr-dani-naslov">
            <div className="vr-naslov-red">
              <div>
                <h2 id="vr-dani-naslov">Naredni dani</h2>
                <p>Izaberi dan za satnu prognozu i preporuku.</p>
              </div>
            </div>
            <div
              className="vr-dani-pomeranje"
              role="group"
              aria-label="Dani prognoze"
            >
              {prognoza.dani.map((stavka) => {
                const trening = planPodaci.plan?.treninzi.find(
                  (t) => t.datum === stavka.datum && t.plan_km > 0,
                );
                return (
                  <button
                    key={stavka.datum}
                    type="button"
                    aria-pressed={izabrani === stavka.datum}
                    onClick={() => postaviIzabrani(stavka.datum)}
                  >
                    <span>{datum(stavka.datum, kratakDan)}</span>
                    <strong>
                      {broj(stavka.minimum, '°')} / {broj(stavka.maksimum, '°')}
                    </strong>
                    <small>
                      {opisVremena(stavka.kod ?? -1)} ·{' '}
                      {broj(stavka.verovatnoca, '%')} kiša
                    </small>
                    {trening && <em>{trening.tip}</em>}
                  </button>
                );
              })}
            </div>
          </section>
          <div className="vr-donji-red">
            <Sati
              sati={prognoza.sati}
              izabrani={izabrani}
              tip={treninzi[0]?.tip}
              sada={prognoza.trenutno.vreme}
            />
            <section className="vr-detalji" aria-labelledby="vr-detalji-naslov">
              <h2 id="vr-detalji-naslov">Detalji dana</h2>
              <dl>
                <div>
                  <dt>
                    <CloudRain size={17} /> Očekivane padavine
                  </dt>
                  <dd>{broj(dnevna.padavine, ' mm')}</dd>
                </div>
                <div>
                  <dt>
                    <Droplets size={17} /> Verovatnoća kiše
                  </dt>
                  <dd>{broj(dnevna.verovatnoca, '%')}</dd>
                </div>
                <div>
                  <dt>
                    <Sun size={17} /> UV indeks
                  </dt>
                  <dd>{broj(dnevna.uv, '')}</dd>
                </div>
                <div>
                  <dt>
                    <Sunrise size={17} /> Izlazak sunca
                  </dt>
                  <dd>{dnevna.izlazak?.slice(11, 16) ?? '—'}</dd>
                </div>
                <div>
                  <dt>
                    <Sunset size={17} /> Zalazak sunca
                  </dt>
                  <dd>{dnevna.zalazak?.slice(11, 16) ?? '—'}</dd>
                </div>
                <div>
                  <dt>
                    <Compass size={17} /> Smer vetra
                  </dt>
                  <dd>{broj(prvi?.smerVetra ?? null, '°')}</dd>
                </div>
                <div>
                  <dt>
                    <Wind size={17} /> Udari vetra
                  </dt>
                  <dd>{broj(prvi?.udari ?? null, ' km/h')}</dd>
                </div>
              </dl>
              <p>
                Vremenska prognoza može da se promeni. Uslove na stazi proveri
                pre polaska.
              </p>
            </section>
          </div>
          <p className="vr-izvor">
            Podaci:{' '}
            <a
              href="https://open-meteo.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open-Meteo
            </a>
            . Vremenska zona: {prognoza.vremenskaZona}.
          </p>
        </>
      )}
    </div>
  );
}
