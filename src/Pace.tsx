import { useState } from 'react';
import { ArrowRight, Timer } from 'lucide-react';
import { calculatePace, formatTime } from '../shared/pace.js';

const distances = [
  { km: 5, label: '5 km', minutes: 25 },
  { km: 10, label: '10 km', minutes: 50 },
  { km: 21.0975, label: 'Polumaraton', minutes: 105 },
  { km: 42.195, label: 'Maraton', minutes: 210 },
];
const distanceLabel = new Intl.NumberFormat('sr-Latn-RS', { maximumFractionDigits: 4 });

export function PaceCalculator({ compact = false }: { compact?: boolean }) {
  const [initial] = useState(() => {
    const query = new URLSearchParams(compact ? '' : location.search);
    const race = distances.find(option => option.km === Number(query.get('distanca'))) ?? distances[3];
    const goal = Number(query.get('cilj'));
    const total = Number.isInteger(goal) && goal > 0 && goal < 86400 ? goal : race.minutes * 60;
    return { race, total, interval: query.get('deonica') === '1' || (!query.has('deonica') && race.km < 12) ? 1 as const : 5 as const };
  });
  const [race, setRace] = useState(initial.race);
  const [interval, setInterval] = useState<1 | 5>(initial.interval);
  const [hours, setHours] = useState(String(Math.floor(initial.total / 3600)));
  const [minutes, setMinutes] = useState(String(Math.floor(initial.total / 60) % 60));
  const [seconds, setSeconds] = useState(String(initial.total % 60));
  const total = Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
  const valid = [hours, minutes, seconds].every(part => /^\d{1,2}$/.test(part)) &&
    Number(hours) <= 23 && Number(minutes) <= 59 && Number(seconds) <= 59 && total > 0;
  const result = valid ? calculatePace(race.km, total, interval) : null;
  const firstSplit = result?.splits[0];
  const details = new URLSearchParams({ distanca: String(race.km), cilj: String(total), deonica: String(interval) });

  function choose(next: typeof race) {
    setRace(next);
    setHours(String(Math.floor(next.minutes / 60)));
    setMinutes(String(next.minutes % 60));
    setSeconds('0');
    setInterval(next.km < 12 ? 1 : 5);
  }

  return <div className={compact ? 'pace-layout compact' : 'pace-layout'}>
    <div className="pace-controls">
      <fieldset><legend>Distanca</legend><div className="pace-options">
        {distances.map(option => <button type="button" className="button secondary" key={option.km}
          aria-pressed={option.km === race.km} onClick={() => choose(option)}>{option.label}</button>)}
      </div></fieldset>
      <fieldset><legend>Ciljno vreme</legend><div className="pace-time">
        <label>Sati<input type="number" min="0" max="23" value={hours} onChange={event => setHours(event.target.value)} /></label>
        <label>Minuti<input type="number" min="0" max="59" value={minutes} onChange={event => setMinutes(event.target.value)} /></label>
        <label>Sekunde<input type="number" min="0" max="59" value={seconds} onChange={event => setSeconds(event.target.value)} /></label>
      </div></fieldset>
      {!valid && <p className="errors" role="status">Unesi vreme od 0:00:01 do 23:59:59.</p>}
      <output className="pace-result" aria-live="polite"><Timer aria-hidden="true" />
        <span><span>Prosečan tempo</span><strong>{result ? formatTime(result.pace, false) : '–'} <small>min/km</small></strong></span>
      </output>
      {compact && <>
        {firstSplit && <dl className="pace-preview"><div><dt>Prolaz na {distanceLabel.format(firstSplit.distance)} km</dt><dd>{formatTime(firstSplit.elapsed)}</dd></div>
          <div><dt>Cilj</dt><dd>{formatTime(total)}</dd></div></dl>}
        <a className="text-action" href={result ? `/tempo?${details}` : '/tempo'}>Otvori kalkulator međuvremena <ArrowRight size={17} aria-hidden="true" /></a>
      </>}
    </div>
    {!compact && <section className="splits" aria-labelledby="splits-title">
      <div className="split wrap"><h2 id="splits-title">Međuvremena</h2>
        <label>Deonica<select value={interval} onChange={event => setInterval(event.target.value === '1' ? 1 : 5)}>
          <option value="1">1 km</option><option value="5">5 km</option>
        </select></label></div>
      {result ? <table><thead><tr><th scope="col">Distanca</th><th scope="col">Deonica</th><th scope="col">Ukupno</th></tr></thead>
        <tbody>{result.splits.map((split, index) => <tr key={split.distance}>
          <th scope="row">{index === result.splits.length - 1 ? 'Cilj · ' : ''}{distanceLabel.format(split.distance)} km</th>
          <td>{formatTime(split.segment)}</td><td>{formatTime(split.elapsed)}</td>
        </tr>)}</tbody></table> : <p>Međuvremena se prikazuju kada uneseš važeće ciljno vreme.</p>}
    </section>}
  </div>;
}

export function Pace() {
  return <>
    <section className="heading"><h1>Kalkulator tempa</h1><p>Izaberi distancu i ciljno vreme. Proveri koliko brzo treba da trčiš i kada da prođeš svaku deonicu pri ravnomernom tempu.</p></section>
    <PaceCalculator />
  </>;
}
