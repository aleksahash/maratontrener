import { CITIES, today, daysBetween, formatDate } from './logic.js';

function description(code) {
  if (code === 0) return 'Vedro';
  if (code <= 3) return 'Oblačnost';
  if (code <= 48) return 'Magla';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Sneg';
  if (code >= 95) return 'Grmljavina';
  return 'Kiša ili pljuskovi';
}

function tile(label, main, detail) {
  const div = document.createElement('div');
  const value = document.createElement('strong');
  value.textContent = main;
  div.append(label, value, detail);
  return div;
}

export function loadWeather(select, target, plan) {
  let active;
  async function refresh() {
    active?.abort();
    const controller = new AbortController();
    active = controller;
    const [name, latitude, longitude] = CITIES[select.value];
    const city = CITIES.beograd;
    const untilRace = plan ? daysBetween(today(), plan.datum_trke) : Infinity;
    const near = untilRace >= 0 && untilRace < 17;
    const params = new URLSearchParams({
      latitude, longitude, timezone: 'Europe/Belgrade', forecast_days: 1,
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    });
    const get = async query => {
      const response = await fetch('https://api.open-meteo.com/v1/forecast?' + query, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])
      });
      if (!response.ok) throw new Error('Prognoza nije dostupna.');
      return (await response.json()).daily;
    };
    const display = (data, date, title) => {
      const index = data?.time.indexOf(date) ?? -1;
      if (index < 0 || !Number.isFinite(data.temperature_2m_max[index])) return tile(title, '—', 'Prognoza još nije dostupna.');
      const precipitation = data.precipitation_probability_max[index];
      const detail = description(data.weather_code[index]) + (Number.isFinite(precipitation) ? ` · padavine ${precipitation}%` : '');
      return tile(title, `${Math.round(data.temperature_2m_min[index])}° / ${Math.round(data.temperature_2m_max[index])}°C`, detail);
    };
    target.textContent = 'Učitavanje prognoze…';
    const raceParams = new URLSearchParams(params);
    if (near) {
      raceParams.set('latitude', city[1]);
      raceParams.set('longitude', city[2]);
      raceParams.set('forecast_days', Math.min(16, untilRace + 1));
    }
    const [local, race] = await Promise.allSettled([get(params), near ? get(raceParams) : Promise.resolve(null)]);
    if (controller.signal.aborted) return;
    target.replaceChildren(
      display(local.value, today(), `Danas · ${name}`),
      near ? display(race.value, plan.datum_trke, `${formatDate(plan.datum_trke)} · ${city[0]}`)
        : tile('Dan trke', '—', !plan ? 'Dodaj plan za prognozu trke.' : untilRace < 0 ? 'Datum trke je prošao.' : 'Prikaz počinje manje od 17 dana pre trke.')
    );
  }
  select.addEventListener('change', refresh);
  refresh();
  return { setPlan(value) { plan = value; refresh(); } };
}
