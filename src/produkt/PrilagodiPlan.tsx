import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Plan } from '../../shared/contracts.js';
import { DAYS, formatDate, today } from '../../shared/logic.js';
import { formatTime } from '../../shared/pace.js';
import { api, km, message, planUrl } from '../api.js';

const dani = [1, 2, 3, 4, 5, 6, 0];

export function Prilagodi({
  plan,
  sacuvano,
  zatvori,
}: {
  plan: Plan;
  sacuvano: (tekst: string) => void;
  zatvori: () => void;
}) {
  const [greska, upisiGresku] = useState('');
  const [slanje, postaviSlanje] = useState(false);
  const [potvrda, postaviPotvrdu] = useState<{
    datum_trke?: string;
    tempo?: number;
    dani?: number[];
    odmor?: boolean;
  }>();
  const [brisanje, potvrdiBrisanje] = useState(false);
  const [preimenovanje, prikaziPreimenovanje] = useState(false);
  const radniDani = JSON.parse(plan.dani) as number[];
  const sledeci = plan.treninzi.find(
    (item) => item.datum > today() && item.zavrsen === 0 && item.plan_km > 0,
  );

  async function potvrdi() {
    if (!potvrda) return;
    upisiGresku('');
    postaviSlanje(true);
    try {
      await api(planUrl(plan.id) + '/prilagodi', 'POST', potvrda);
      sacuvano(
        potvrda.odmor
          ? 'Trening je zamenjen danom odmora.'
          : 'Plan je prilagođen.',
      );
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
      ...(noviDani.length !== radniDani.length ||
      noviDani.some((dan) => !radniDani.includes(dan))
        ? { dani: noviDani }
        : {}),
    };
    if (!Object.keys(promene).length) {
      upisiGresku('Promeni datum, tempo ili dane treninga.');
      return;
    }
    upisiGresku('');
    postaviPotvrdu(promene);
  }

  return (
    <section className="mt-rad-editor" aria-labelledby="raspored-izmena">
      <div className="mt-rad-red">
        <h2 id="raspored-izmena">Prilagodi plan</h2>
        <button className="mt-rad-link" disabled={slanje} onClick={zatvori}>
          Zatvori izmene
        </button>
      </div>
      <form
        className="mt-rad-forma"
        onSubmit={pripremi}
        onChange={() => postaviPotvrdu(undefined)}
      >
        <div className="mt-rad-polja">
          <label>
            Novi datum trke
            <input
              name="datum_trke"
              type="date"
              defaultValue={plan.datum_trke}
              required
            />
          </label>
          <label>
            Ciljni tempo (min/km)
            <input
              name="tempo"
              type="number"
              defaultValue={plan.tempo}
              min="2"
              max="30"
              step="any"
              required
            />
          </label>
        </div>
        <fieldset>
          <legend>Dani za trening</legend>
          <div className="mt-rad-dani">
            {dani.map((dan) => (
              <label key={dan}>
                <input
                  name="dan"
                  type="checkbox"
                  value={dan}
                  defaultChecked={radniDani.includes(dan)}
                />
                {DAYS[dan]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-rad-akcije">
          <button className="dugme-sporedno" disabled={slanje}>
            Pregledaj izmene
          </button>
          <button
            type="button"
            className="mt-rad-link"
            disabled={slanje || !sledeci}
            onClick={() => {
              postaviPotvrdu({ odmor: true });
              upisiGresku('');
            }}
          >
            Predloži dan odmora
          </button>
        </div>
      </form>
      {potvrda && (
        <div className="mt-rad-potvrda" role="status">
          <p>
            {potvrda.odmor && sledeci
              ? `${sledeci.tip} (${km(sledeci.plan_km)} km, ${formatDate(sledeci.datum)}) biće zamenjen odmorom.`
              : 'Izmene će preračunati buduće treninge.'}
          </p>
          {!potvrda.odmor && (
            <ul>
              {potvrda.datum_trke && (
                <li>Datum trke {formatDate(potvrda.datum_trke)}</li>
              )}
              {potvrda.tempo !== undefined && (
                <li>Tempo {formatTime(potvrda.tempo * 60, false)} min/km</li>
              )}
              {potvrda.dani && (
                <li>
                  Dani treninga{' '}
                  {potvrda.dani.map((dan) => DAYS[dan]).join(', ') ||
                    'nisu izabrani'}
                </li>
              )}
            </ul>
          )}
          <div className="mt-rad-akcije">
            <button
              className="dugme"
              disabled={slanje}
              onClick={() => void potvrdi()}
            >
              Potvrdi {potvrda.odmor ? 'odmor' : 'izmene'}
            </button>
            <button
              className="mt-rad-link"
              disabled={slanje}
              onClick={() => postaviPotvrdu(undefined)}
            >
              Otkaži
            </button>
          </div>
        </div>
      )}
      <div className="mt-rad-akcije">
        <button
          type="button"
          className="mt-rad-link"
          disabled={slanje}
          aria-expanded={preimenovanje}
          onClick={() => prikaziPreimenovanje(!preimenovanje)}
        >
          Uredi ime plana
        </button>
        <button
          type="button"
          className="mt-rad-link"
          disabled={slanje}
          aria-expanded={brisanje}
          onClick={() => potvrdiBrisanje(!brisanje)}
        >
          Obriši plan
        </button>
      </div>
      {preimenovanje && (
        <form
          className="mt-rad-akcije"
          onSubmit={(event) => {
            event.preventDefault();
            void promeniPlan('PATCH', {
              ime: new FormData(event.currentTarget).get('ime'),
            });
          }}
        >
          <label>
            Ime ili nadimak plana
            <input name="ime" defaultValue={plan.ime} maxLength={60} required />
          </label>
          <button className="dugme-sporedno" disabled={slanje}>
            Sačuvaj ime
          </button>
        </form>
      )}
      {brisanje && (
        <div className="mt-rad-potvrda">
          <p>Brisanjem plana uklonićeš i sve njegove treninge i rezultate.</p>
          <div className="mt-rad-akcije">
            <button
              className="dugme-sporedno"
              disabled={slanje}
              onClick={() => void promeniPlan('DELETE')}
            >
              Potvrdi brisanje
            </button>
            <button
              className="mt-rad-link"
              disabled={slanje}
              onClick={() => potvrdiBrisanje(false)}
            >
              Otkaži brisanje
            </button>
          </div>
        </div>
      )}
      {greska && (
        <p className="mt-rad-greska" role="alert">
          {greska}
        </p>
      )}
    </section>
  );
}
