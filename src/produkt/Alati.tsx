import { useEffect, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import {
  napraviProlaze,
  rasporedOkrepe,
  sekundeIzVremena,
  vremeIzSekundi,
} from '../../shared/trkacki-alati.js';
import type { Strategija } from '../../shared/trkacki-alati.js';
import type { Dnevnik, Okrepa } from '../../shared/contracts.js';
import { api, message } from '../api.js';
import './alati.css';

const distance = [
  [5, '5 km'],
  [10, '10 km'],
  [21.0975, 'Polumaraton'],
  [42.195, 'Maraton'],
] as const;
const prikazDistance = new Intl.NumberFormat('sr-Latn-RS', {
  maximumFractionDigits: 4,
});

const strategije: Record<Strategija, string> = {
  ravnomeran: 'Drži isti tempo od starta do cilja.',
  'brza-druga':
    'Prvu polovinu trči oko 2% sporijim tempom od proseka, pa ubrzaj u drugoj.',
  kontrolisan:
    'Prvih 10% distance trči oko 4% sporijim tempom od proseka, pa pređi na nešto brži tempo.',
};

export function Alati({ prijavljen }: { prijavljen: boolean }) {
  const [alat, postaviAlat] = useState<'tempo' | 'okrepa'>(() =>
    new URLSearchParams(location.search).get('alat') === 'okrepa'
      ? 'okrepa'
      : 'tempo',
  );

  function promeniKarticu(dogadjaj: KeyboardEvent<HTMLButtonElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(dogadjaj.key))
      return;
    dogadjaj.preventDefault();
    const sledeci =
      dogadjaj.key === 'Home'
        ? 'tempo'
        : dogadjaj.key === 'End'
          ? 'okrepa'
          : alat === 'tempo'
            ? 'okrepa'
            : 'tempo';
    postaviAlat(sledeci);
    document.getElementById(`kartica-${sledeci}`)?.focus();
  }

  return (
    <section className="trkacki-alati" aria-labelledby="trkacki-alati-naslov">
      <header className="alat-zaglavlje">
        <h1 id="trkacki-alati-naslov">Trkački alati</h1>
        <p>
          Isplaniraj tempo, prolaze po kilometru i unos tečnosti i energije za
          trku.
        </p>
      </header>
      <div
        role="tablist"
        aria-label="Trkački alati"
        className="alat-navigacija"
      >
        {(
          [
            ['tempo', 'Tempo i prolazi'],
            ['okrepa', 'Plan tečnosti i energije'],
          ] as const
        ).map(([kartica, naziv]) => (
          <button
            key={kartica}
            type="button"
            role="tab"
            id={`kartica-${kartica}`}
            aria-selected={alat === kartica}
            aria-controls={`panel-${kartica}`}
            tabIndex={alat === kartica ? 0 : -1}
            onClick={() => postaviAlat(kartica)}
            onKeyDown={promeniKarticu}
          >
            {naziv}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="panel-tempo"
        aria-labelledby="kartica-tempo"
        hidden={alat !== 'tempo'}
      >
        <Tempo />
      </div>
      <div
        role="tabpanel"
        id="panel-okrepa"
        aria-labelledby="kartica-okrepa"
        hidden={alat !== 'okrepa'}
      >
        <PlanOkrepe prijavljen={prijavljen} aktivan={alat === 'okrepa'} />
      </div>
    </section>
  );
}

function Tempo() {
  const upit = new URLSearchParams(location.search);
  const distancaIzUpita = upit.get('trka');
  const vremeIzUpita = upit.get('vreme') ?? '';
  const [izbor, postaviIzbor] = useState(() =>
    distance.some(([km]) => String(km) === distancaIzUpita) && distancaIzUpita
      ? distancaIzUpita
      : '42.195',
  );
  const [unosDistance, postaviUnosDistance] = useState('');
  const [unosVremena, postaviUnosVremena] = useState(() =>
    sekundeIzVremena(vremeIzUpita) ? vremeIzUpita : '4:00:00',
  );
  const [strategija, postaviStrategiju] = useState<Strategija>('ravnomeran');
  const distanca =
    izbor === 'druga'
      ? Number(unosDistance.trim().replace(',', '.'))
      : Number(izbor);
  const vreme = sekundeIzVremena(unosVremena);
  const prolazi = vreme ? napraviProlaze(distanca, vreme, strategija) : [];
  const validno = Boolean(vreme && prolazi.length);

  return (
    <div className="alat-mreza">
      <section className="alat-unosi" aria-labelledby="tempo-naslov">
        <h2 id="tempo-naslov">Cilj trke</h2>
        <label>
          Distanca
          <select
            value={izbor}
            onChange={(dogadjaj) => postaviIzbor(dogadjaj.target.value)}
          >
            {distance.map(([vrednost, naziv]) => (
              <option key={vrednost} value={vrednost}>
                {naziv}
              </option>
            ))}
            <option value="druga">Druga distanca</option>
          </select>
        </label>
        {izbor === 'druga' && (
          <label>
            Distanca (km)
            <input
              value={unosDistance}
              onChange={(dogadjaj) =>
                postaviUnosDistance(dogadjaj.target.value)
              }
              inputMode="decimal"
              placeholder="Npr. 15,5"
            />
            <small>Unesi distancu do 500 km.</small>
          </label>
        )}
        <label>
          Ciljno vreme
          <input
            value={unosVremena}
            onChange={(dogadjaj) => postaviUnosVremena(dogadjaj.target.value)}
            placeholder="4:00:00"
          />
          <small>Sati:minuti:sekunde ili minuti:sekunde</small>
        </label>
        <label>
          Strategija tempa
          <select
            value={strategija}
            onChange={(dogadjaj) =>
              postaviStrategiju(dogadjaj.target.value as Strategija)
            }
          >
            <option value="ravnomeran">Ravnomeran tempo</option>
            <option value="brza-druga">Brža druga polovina</option>
            <option value="kontrolisan">Kontrolisani početak</option>
          </select>
          <small>{strategije[strategija]}</small>
        </label>
      </section>
      <section className="alat-rezultati" aria-labelledby="prolazi-naslov">
        <h2 id="prolazi-naslov">Prolazi po kilometru</h2>
        {validno && vreme ? (
          <>
            <div
              className="alat-tempo"
              aria-label="Prosečan tempo"
              aria-live="polite"
            >
              <div>
                <strong>{vremeIzSekundi(vreme / distanca)}</strong>
                <span>min/km</span>
              </div>
              <div>
                <strong>{vremeIzSekundi((vreme * 1.609344) / distanca)}</strong>
                <span>min/milji</span>
              </div>
            </div>
            <table className="alat-tabela">
              <thead>
                <tr>
                  <th scope="col">Distanca</th>
                  <th scope="col">Deonica</th>
                  <th scope="col">Ukupno</th>
                </tr>
              </thead>
              <tbody>
                {prolazi.map(({ kilometar, deonica, prolaz }) => (
                  <tr
                    key={kilometar}
                    className={kilometar === distanca ? 'alat-cilj' : undefined}
                  >
                    <th scope="row">
                      {kilometar === distanca && 'Cilj · '}
                      {prikazDistance.format(kilometar)} km
                    </th>
                    <td>{vremeIzSekundi(deonica)}</td>
                    <td>{vremeIzSekundi(prolaz)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <p role="status">
            Unesi ispravnu distancu i ciljno vreme da vidiš prolaze.
          </p>
        )}
      </section>
    </div>
  );
}

const pocetnaOkrepa: Okrepa = { trajanje: 240, tecnost: 20, energija: 40 };

function PlanOkrepe({
  prijavljen,
  aktivan,
}: {
  prijavljen: boolean;
  aktivan: boolean;
}) {
  const [plan, postaviPlan] = useState(pocetnaOkrepa);
  const [stanje, postaviStanje] = useState<
    'spremno' | 'učitavanje' | 'čuvanje'
  >('spremno');
  const [greska, postaviGresku] = useState('');
  const [potvrda, postaviPotvrdu] = useState('');
  const [ucitan, postaviUcitan] = useState(false);

  useEffect(() => {
    if (!prijavljen || !aktivan || ucitan) return;
    let otkazan = false;
    postaviStanje('učitavanje');
    api<Dnevnik>('/api/dnevnik')
      .then(({ okrepa }) => {
        if (!otkazan && okrepa) postaviPlan(okrepa);
      })
      .catch((greskaPriUcitanju) => {
        if (!otkazan) postaviGresku(message(greskaPriUcitanju));
      })
      .finally(() => {
        if (!otkazan) {
          postaviStanje('spremno');
          postaviUcitan(true);
        }
      });
    return () => {
      otkazan = true;
    };
  }, [prijavljen, aktivan, ucitan]);

  const validno =
    Number.isInteger(plan.trajanje) &&
    plan.trajanje > 0 &&
    plan.trajanje <= 1440 &&
    [plan.tecnost, plan.energija].every(
      (interval) =>
        Number.isInteger(interval) && interval >= 0 && interval <= 1440,
    );
  const raspored = validno ? rasporedOkrepe(plan) : [];

  async function sacuvaj(dogadjaj: FormEvent<HTMLFormElement>) {
    dogadjaj.preventDefault();
    if (!prijavljen || !validno || stanje !== 'spremno') return;
    postaviStanje('čuvanje');
    postaviGresku('');
    postaviPotvrdu('');
    try {
      await api('/api/dnevnik/okrepa', 'PUT', plan);
      postaviPotvrdu('Plan unosa je sačuvan.');
    } catch (greskaPriCuvanju) {
      postaviGresku(message(greskaPriCuvanju));
    } finally {
      postaviStanje('spremno');
    }
  }

  return (
    <div className="alat-mreza">
      <form
        className="alat-unosi"
        onSubmit={sacuvaj}
        aria-labelledby="unos-naslov"
      >
        <h2 id="unos-naslov">Plan tečnosti i energije</h2>
        <p>
          Unesi intervale za tečnost i energiju koje si isprobao na treningu.
          Nula isključuje podsetnik.
        </p>
        <fieldset disabled={stanje !== 'spremno' || (prijavljen && !ucitan)}>
          {(
            [
              ['trajanje', 'Planirano trajanje (min)'],
              ['tecnost', 'Tečnost na svakih (min)'],
              ['energija', 'Energija na svakih (min)'],
            ] as const
          ).map(([polje, naziv]) => (
            <label key={polje}>
              {naziv}
              <input
                type="number"
                required
                min={polje === 'trajanje' ? 1 : 0}
                max={1440}
                step={1}
                value={Number.isNaN(plan[polje]) ? '' : plan[polje]}
                onChange={(dogadjaj) => {
                  const vrednost = dogadjaj.currentTarget.valueAsNumber;
                  postaviPlan((prethodni) => ({
                    ...prethodni,
                    [polje]: vrednost,
                  }));
                  postaviPotvrdu('');
                }}
              />
            </label>
          ))}
          {prijavljen && (
            <button className="dugme" type="submit" disabled={!validno}>
              {stanje === 'čuvanje' ? 'Čuvanje…' : 'Sačuvaj plan unosa'}
            </button>
          )}
        </fieldset>
        {stanje === 'učitavanje' && (
          <p role="status">Učitavam sačuvani plan…</p>
        )}
        {!prijavljen && <p>Prijavi se da sačuvaš svoj plan.</p>}
        {greska && (
          <p className="alat-greska" role="alert">
            {greska}
          </p>
        )}
        {potvrda && <p role="status">{potvrda}</p>}
      </form>
      <section className="alat-rezultati" aria-labelledby="podsetnici-naslov">
        <h2 id="podsetnici-naslov">Raspored podsetnika</h2>
        {raspored.length > 0 ? (
          <table className="alat-tabela">
            <thead>
              <tr>
                <th scope="col">Vreme od starta</th>
                <th scope="col">Podsetnik</th>
              </tr>
            </thead>
            <tbody>
              {raspored.map(({ minut, tecnost, energija }) => (
                <tr key={minut}>
                  <th scope="row">{vremeIzSekundi(minut * 60)}</th>
                  <td>
                    {tecnost
                      ? energija
                        ? 'Tečnost i energija'
                        : 'Tečnost'
                      : 'Energija'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p role="status">
            {validno
              ? 'Nema podsetnika pre cilja.'
              : 'Unesi trajanje i intervale u celim minutima.'}
          </p>
        )}
      </section>
    </div>
  );
}
