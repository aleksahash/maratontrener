import { useEffect, useId, useState } from 'react';
import { CloudSun } from 'lucide-react';
import { CITIES, daysBetween, formatDate, today, validDate } from '../../shared/logic.js';
import type { City } from '../../shared/logic.js';
import './prognoza.css';

const kljucGrada = 'maraton-grad';
const nedostupno = 'Prognoza trenutno nije dostupna.';

type DnevniPodaci = {
  time: string[];
  weather_code: (number | null)[];
  temperature_2m_min: (number | null)[];
  temperature_2m_max: (number | null)[];
  precipitation_probability_max: (number | null)[];
};

type Rezultat = { najniza: number; najvisa: number; vreme: string; padavine?: number };

function opis(kod: number | null | undefined) {
  if (kod == null) return '';
  if (kod === 0) return 'Vedro';
  if (kod <= 3) return 'Oblačnost';
  if (kod <= 48) return 'Magla';
  if (kod === 56 || kod === 57 || kod === 66 || kod === 67) return 'Ledena kiša';
  if ((kod >= 71 && kod <= 77) || kod === 85 || kod === 86) return 'Sneg';
  if (kod >= 95) return 'Grmljavina';
  return 'Kiša ili pljuskovi';
}

function sacuvaniGrad(): City {
  try {
    const grad = localStorage.getItem(kljucGrada);
    if (grad && Object.hasOwn(CITIES, grad)) return grad as City;
  } catch { /* Podešavanje može biti isključeno u privatnom režimu. */ }
  return 'beograd';
}

async function ucitajPrognozu(grad: City, datum: string, signal: AbortSignal): Promise<Rezultat> {
  const [, latitude, longitude] = CITIES[grad];
  const upit = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: 'Europe/Belgrade',
    start_date: datum,
    end_date: datum,
    daily: 'temperature_2m_min,temperature_2m_max,weather_code,precipitation_probability_max',
  });
  const odgovor = await fetch('https://api.open-meteo.com/v1/forecast?' + upit, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8_000)]),
  });
  if (!odgovor.ok) throw new Error(nedostupno);
  const { daily }: { daily?: Partial<DnevniPodaci> } = await odgovor.json();
  const red = daily?.time?.indexOf(datum) ?? -1;
  const najniza = daily?.temperature_2m_min?.[red];
  const najvisa = daily?.temperature_2m_max?.[red];
  if (typeof najniza !== 'number' || typeof najvisa !== 'number') throw new Error(nedostupno);
  const padavine = daily?.precipitation_probability_max?.[red];
  return { najniza: Math.round(najniza), najvisa: Math.round(najvisa), vreme: opis(daily?.weather_code?.[red]), padavine: padavine ?? undefined };
}

export function Prognoza({ datum }: { datum: string }) {
  const naslov = useId();
  const [grad, postaviGrad] = useState(sacuvaniGrad);
  const [pokusaj, ponovi] = useState(0);
  const [stanje, postaviStanje] = useState<{ zahtev: string; prognoza: Rezultat | null }>();
  const datumIspravan = validDate(datum);
  const razmak = datumIspravan ? daysBetween(today(), datum) : -1;
  const uOpsegu = razmak >= 0 && razmak < 16;
  const zahtev = grad + '/' + datum + '/' + pokusaj;
  const rezultat = stanje?.zahtev === zahtev ? stanje.prognoza : undefined;

  useEffect(() => {
    if (!uOpsegu) return;
    const kontroler = new AbortController();
    void ucitajPrognozu(grad, datum, kontroler.signal).then(prognoza => {
      if (!kontroler.signal.aborted) postaviStanje({ zahtev, prognoza });
    }).catch(() => {
      if (!kontroler.signal.aborted) postaviStanje({ zahtev, prognoza: null });
    });
    return () => kontroler.abort();
  }, [grad, datum, zahtev, uOpsegu]);

  return <section className="mt-prognoza" aria-labelledby={naslov}>
    <div className="mt-prognoza-zaglavlje">
      <div><CloudSun size={18} aria-hidden="true" /><h3 id={naslov}>Prognoza za trening</h3></div>
      <label>Grad<select value={grad} onChange={event => {
        const vrednost = event.target.value as City;
        postaviGrad(vrednost);
        try { localStorage.setItem(kljucGrada, vrednost); } catch { /* Izbor važi dok je stranica otvorena. */ }
      }}>
        {Object.entries(CITIES).map(([id, [ime]]) => <option key={id} value={id}>{ime}</option>)}
      </select></label>
    </div>
    <div aria-live="polite" className="mt-prognoza-stanje">
      {datumIspravan && <time dateTime={datum}>{formatDate(datum)}</time>}
      {!uOpsegu ? <p>{razmak < 0 ? 'Prognoza je dostupna za predstojeće treninge.' : 'Prognoza će biti dostupna bliže datumu treninga.'}</p>
        : rezultat === undefined ? <p>Učitavam prognozu…</p>
        : rezultat === null ? <p>{nedostupno} <button type="button" onClick={() => ponovi(pokusaj + 1)}>Pokušaj ponovo</button></p>
        : <p><strong>{rezultat.najniza} do {rezultat.najvisa} °C</strong>{rezultat.vreme && <> · {rezultat.vreme}</>}
          {rezultat.padavine !== undefined && <> · Verovatnoća padavina do {rezultat.padavine}%</>}</p>}
    </div>
    {rezultat && <a href="https://open-meteo.com/">Izvor Open-Meteo</a>}
  </section>;
}
