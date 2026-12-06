import { useEffect, useState } from 'react';
import { ArrowUpRight, CloudSun, MapPin } from 'lucide-react';
import { CITIES, daysBetween, formatDate, today } from '../shared/logic.js';
import type { City } from '../shared/logic.js';

type Forecast = { temperature: string; detail: string };
type Daily = {
  time: string[];
  weather_code: number[];
  temperature_2m_min: (number | null)[];
  temperature_2m_max: (number | null)[];
  precipitation_probability_max: (number | null)[];
};

function description(code: number) {
  if (code === 0) return 'Vedro';
  if (code <= 3) return 'Oblačnost';
  if (code <= 48) return 'Magla';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Sneg';
  if (code >= 95) return 'Grmljavina';
  return 'Kiša ili pljuskovi';
}

const unavailable: Forecast = { temperature: '–', detail: 'Prognoza još nije dostupna.' };

async function getForecast(city: City, date: string, days: number, signal: AbortSignal): Promise<Forecast> {
  const [, latitude, longitude] = CITIES[city];
  const params = new URLSearchParams({
    latitude: String(latitude), longitude: String(longitude), timezone: 'Europe/Belgrade', forecast_days: String(days),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  });
  const response = await fetch('https://api.open-meteo.com/v1/forecast?' + params, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
  if (!response.ok) return unavailable;
  const { daily }: { daily?: Daily } = await response.json();
  if (!daily) return unavailable;
  const index = daily.time.indexOf(date);
  const low = daily.temperature_2m_min[index];
  const high = daily.temperature_2m_max[index];
  if (typeof low !== 'number' || typeof high !== 'number') return unavailable;
  const precipitation = daily.precipitation_probability_max[index];
  return {
    temperature: Math.round(low) + '° / ' + Math.round(high) + '°C',
    detail: description(daily.weather_code[index]) + (Number.isFinite(precipitation) ? ' · padavine ' + precipitation + '%' : ''),
  };
}

function useForecast(city: City, date: string | undefined, days: number) {
  const [result, setResult] = useState<Forecast>();
  useEffect(() => {
    setResult(undefined);
    if (!date) return;
    const controller = new AbortController();
    getForecast(city, date, days, controller.signal).catch(() => unavailable).then(value => {
      if (!controller.signal.aborted) setResult(value);
    });
    return () => controller.abort();
  }, [city, date, days]);
  return result;
}

function Reading({ title, data }: { title: string; data?: Forecast }) {
  return <div className="home-reading">
    <h3>{title}</h3>
    <strong>{data?.temperature ?? '…'}</strong>
    <p>{data?.detail ?? 'Učitavanje prognoze…'}</p>
  </div>;
}

export function Weather({ raceDate }: { raceDate?: string }) {
  const [city, setCity] = useState<City>(() => {
    const saved = localStorage.getItem('maraton-grad');
    return saved && saved in CITIES ? saved as City : 'beograd';
  });
  const date = today();
  const untilRace = raceDate ? daysBetween(date, raceDate) : Infinity;
  const near = untilRace >= 0 && untilRace < 17;
  const local = useForecast(city, date, 1);
  const race = useForecast('beograd', near ? raceDate : undefined, Math.min(16, untilRace + 1));
  const raceInfo = !raceDate ? 'Dodaj plan za prognozu trke.' : untilRace < 0 ? 'Datum trke je prošao.' : 'Prikaz počinje manje od 17 dana pre trke.';
  return <article className="home-weather">
    <div className="home-weather-title">
      <div className="home-section-title"><CloudSun aria-hidden="true" /><h2>Vreme za trčanje</h2></div>
      <label className="home-city"><MapPin size={15} aria-hidden="true" /><span className="visually-hidden">Grad prognoze</span>
        <select id="weather-city" value={city} onChange={event => {
          const selected = event.target.value as City;
          setCity(selected);
          localStorage.setItem('maraton-grad', selected);
        }}>
          {Object.entries(CITIES).map(([id, [name]]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
    </div>
    <div className="home-readings" id="forecast" aria-live="polite">
      <Reading title={'Danas · ' + CITIES[city][0]} data={local} />
      <Reading title={near && raceDate ? formatDate(raceDate) + ' · Beograd' : 'Dan trke'} data={near ? race : { temperature: '–', detail: raceInfo }} />
    </div>
    <a className="home-source" href="https://open-meteo.com">Podaci · Open-Meteo <ArrowUpRight size={14} aria-hidden="true" /></a>
  </article>;
}
