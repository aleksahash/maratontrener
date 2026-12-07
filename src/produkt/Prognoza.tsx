import { useEffect, useId, useState } from 'react';
import { CloudSun } from 'lucide-react';
import {
  daysBetween,
  formatDate,
  today,
  validDate,
} from '../../shared/logic.js';
import { oceniUslove, opisVremena } from '../../shared/vreme.js';
import { sacuvanoMesto, ucitajVreme } from './vreme-api.js';
import './prognoza.css';

type Rezultat = {
  minimum: number | null;
  maksimum: number | null;
  kod: number | null;
  padavine: number | null;
  preporuka: string;
};

export function Prognoza({ datum, tip }: { datum: string; tip?: string }) {
  const naslov = useId();
  const [mesto] = useState(sacuvanoMesto);
  const [pokusaj, ponovi] = useState(0);
  const [stanje, postaviStanje] = useState<{
    zahtev: string;
    prognoza: Rezultat | null;
  }>();
  const razmak = validDate(datum) ? daysBetween(today(), datum) : -1;
  const uOpsegu = razmak >= 0 && razmak < 16;
  const zahtev = `${mesto.sirina}/${mesto.duzina}/${datum}/${pokusaj}`;
  const rezultat = stanje?.zahtev === zahtev ? stanje.prognoza : undefined;

  useEffect(() => {
    if (!uOpsegu) return;
    const kontroler = new AbortController();
    void ucitajVreme(mesto, kontroler.signal)
      .then((podaci) => {
        const dan = podaci.dani.find((stavka) => stavka.datum === datum);
        const prvi = podaci.sati.find(
          (sat) =>
            sat.vreme.slice(0, 10) === datum &&
            Number(sat.vreme.slice(11, 13)) >= 7 &&
            Number(sat.vreme.slice(11, 13)) <= 20,
        );
        if (!dan) throw new Error('Nema podataka za izabrani dan.');
        if (!kontroler.signal.aborted)
          postaviStanje({
            zahtev,
            prognoza: {
              minimum: dan.minimum,
              maksimum: dan.maksimum,
              kod: dan.kod,
              padavine: dan.verovatnoca,
              preporuka: prvi
                ? oceniUslove(prvi, tip).razlog
                : 'Satna prognoza još nije dostupna.',
            },
          });
      })
      .catch(() => {
        if (!kontroler.signal.aborted)
          postaviStanje({ zahtev, prognoza: null });
      });
    return () => kontroler.abort();
  }, [mesto, datum, tip, zahtev, uOpsegu]);

  return (
    <section className="mt-prognoza" aria-labelledby={naslov}>
      <div className="mt-prognoza-zaglavlje">
        <div>
          <CloudSun size={18} aria-hidden="true" />
          <h3 id={naslov}>Prognoza za trening</h3>
        </div>
        <span>{mesto.ime}</span>
      </div>
      <div aria-live="polite" className="mt-prognoza-stanje">
        {validDate(datum) && <time dateTime={datum}>{formatDate(datum)}</time>}
        {!uOpsegu ? (
          <p>
            {razmak < 0
              ? 'Prognoza je dostupna za predstojeće treninge.'
              : 'Prognoza će biti dostupna bliže datumu treninga.'}
          </p>
        ) : rezultat === undefined ? (
          <p>Učitavam prognozu…</p>
        ) : rezultat === null ? (
          <p>
            Prognoza nije dostupna.{' '}
            <button type="button" onClick={() => ponovi((broj) => broj + 1)}>
              Pokušaj ponovo
            </button>
          </p>
        ) : (
          <p>
            <strong>
              {rezultat.minimum === null ? '—' : Math.round(rezultat.minimum)}{' '}
              do{' '}
              {rezultat.maksimum === null ? '—' : Math.round(rezultat.maksimum)}{' '}
              °C
            </strong>
            {' · '}
            {opisVremena(rezultat.kod ?? -1)}
            {rezultat.padavine !== null && (
              <> · Kiša do {Math.round(rezultat.padavine)}%</>
            )}
          </p>
        )}
      </div>
      {rezultat && <p>{rezultat.preporuka}</p>}
      <div className="mt-prognoza-veze">
        <a href="/vreme">Detaljna prognoza i promena mesta</a>
        <a href="https://open-meteo.com/">Izvor Open-Meteo</a>
      </div>
    </section>
  );
}
