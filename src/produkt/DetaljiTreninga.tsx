import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Plan, Training } from '../../shared/contracts.js';
import { addDays, formatDate, today } from '../../shared/logic.js';
import { formatTime } from '../../shared/pace.js';
import { ApiError, api, km, message, planUrl } from '../api.js';
import { statusTreninga } from './podaci.js';
import { Prognoza } from './Prognoza.js';

export function Detalji({
  plan,
  trening,
  sacuvano,
  zatvori,
}: {
  plan: Plan;
  trening: Training;
  sacuvano: (tekst: string) => void;
  zatvori: () => void;
}) {
  const [greska, upisiGresku] = useState('');
  const [slanje, postaviSlanje] = useState(false);
  const [opcija, postaviOpciju] = useState(trening.opcija);
  const [pomeranje, postaviPomeranje] = useState(false);
  const naslov = useRef<HTMLHeadingElement>(null);
  const danas = today();
  const sutra = addDays(danas, 1);
  useEffect(() => {
    naslov.current?.focus();
  }, []);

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
    void posalji(
      {
        opcija,
        stvarno_km: opcija === 'cucnjevi' ? 0 : Number(polja.get('stvarno_km')),
        stvarno_min: Number(polja.get('stvarno_min')),
        zavrsen: 1,
        ...(napor ? { napor: Number(napor) } : {}),
      },
      'Rezultat je sačuvan.',
    );
  }

  return (
    <section
      className="mt-rad-editor"
      aria-labelledby="raspored-detalji"
      aria-busy={slanje}
    >
      <div className="mt-rad-red">
        <div>
          <h3 id="raspored-detalji" tabIndex={-1} ref={naslov}>
            {trening.tip}
          </h3>
          <p>
            {formatDate(trening.datum)} · {statusTreninga(trening, danas)}
          </p>
        </div>
        <button
          type="button"
          className="mt-rad-link"
          disabled={slanje}
          onClick={zatvori}
        >
          Zatvori detalje
        </button>
      </div>
      {trening.plan_km > 0 && (
        <p>
          Planirano {km(trening.plan_km)} km · {trening.trajanje} min
          {Boolean(trening.ciljni_tempo) && (
            <> · {formatTime(trening.ciljni_tempo!, false)} min/km</>
          )}
        </p>
      )}
      {trening.datum >= danas && trening.plan_km > 0 && (
        <Prognoza datum={trening.datum} tip={trening.tip} />
      )}
      {trening.plan_km > 0 && (
        <p>
          Intenzitet: lagano, tempom pri kojem možeš da razgovaraš.
          {trening.tip.startsWith('Dugo') &&
            ' Predviđeno je više vremena na nogama.'}
          {trening.tip.toLowerCase().includes('hodanje') &&
            ' Smenjuj hodanje i lagano trčanje.'}
        </p>
      )}
      {trening.zavrsen === 1 && (
        <p>
          Zabeleženo{' '}
          {trening.opcija === 'cucnjevi'
            ? 'čučnjevi'
            : km(trening.stvarno_km) + ' km'}
          {' · '}
          {km(trening.stvarno_min)} min
          {trening.napor && <> · Napor {trening.napor}/10</>}
        </p>
      )}
      {trening.datum <= danas && (
        <form className="mt-rad-forma" onSubmit={sacuvaj}>
          {trening.plan_km > 0 && !trening.tip.startsWith('Dugo') && (
            <label>
              Vrsta aktivnosti
              <select
                value={opcija}
                onChange={(event) =>
                  postaviOpciju(
                    event.target.value === 'cucnjevi' ? 'cucnjevi' : 'trcanje',
                  )
                }
              >
                <option value="trcanje">Trčanje</option>
                <option value="cucnjevi">Čučnjevi</option>
              </select>
            </label>
          )}
          <div className="mt-rad-polja">
            {opcija === 'trcanje' && (
              <label>
                Pređena kilometraža (km)
                <input
                  name="stvarno_km"
                  defaultValue={trening.stvarno_km || ''}
                  type="number"
                  min="0.01"
                  max="150"
                  step="any"
                  required
                />
              </label>
            )}
            <label>
              Trajanje (min)
              <input
                name="stvarno_min"
                defaultValue={trening.stvarno_min || ''}
                type="number"
                min="0.01"
                max="1440"
                step="any"
                required
              />
            </label>
            <label>
              Osećaj napora (1–10)
              <input
                name="napor"
                defaultValue={trening.napor ?? ''}
                type="number"
                min="1"
                max="10"
              />
            </label>
          </div>
          <div className="mt-rad-akcije">
            <button className="dugme" disabled={slanje}>
              {trening.zavrsen === 1 ? 'Sačuvaj izmene' : 'Unesi rezultat'}
            </button>
            {trening.zavrsen !== 2 && (
              <button
                type="button"
                className="dugme-sporedno"
                disabled={slanje}
                onClick={() =>
                  void posalji(
                    { opcija: 'trcanje', zavrsen: 2 },
                    'Trening je označen kao propušten.',
                  )
                }
              >
                Označi kao propušteno
              </button>
            )}
            {trening.zavrsen !== 0 && (
              <button
                type="button"
                className="mt-rad-link"
                disabled={slanje}
                onClick={() =>
                  void posalji(
                    { opcija: 'trcanje', zavrsen: 0 },
                    'Zapis treninga je poništen.',
                  )
                }
              >
                Poništi zapis
              </button>
            )}
          </div>
        </form>
      )}
      {trening.zavrsen === 0 &&
        trening.plan_km > 0 &&
        trening.datum > danas && (
          <button
            type="button"
            className="mt-rad-link"
            aria-expanded={pomeranje}
            onClick={() => postaviPomeranje(!pomeranje)}
          >
            Pomeri trening
          </button>
        )}
      {pomeranje && (
        <form
          className="mt-rad-akcije"
          onSubmit={(event) => {
            event.preventDefault();
            const datum = new FormData(event.currentTarget).get('datum');
            if (datum === trening.datum) {
              upisiGresku('Izaberi datum različit od postojećeg.');
              return;
            }
            void posalji({ datum }, 'Trening je pomeren.');
          }}
        >
          <label>
            Novi datum
            <input
              name="datum"
              type="date"
              min={sutra > plan.pocetak ? sutra : plan.pocetak}
              max={addDays(plan.datum_trke, -1)}
              required
            />
          </label>
          <button className="dugme-sporedno" disabled={slanje}>
            Potvrdi pomeranje
          </button>
        </form>
      )}
      {greska && (
        <p className="mt-rad-greska" role="alert">
          {greska}
        </p>
      )}
    </section>
  );
}
