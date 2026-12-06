import { useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, Check, Flag, Route, Timer } from 'lucide-react';
import { calculatePace, formatTime } from '../shared/pace.js';
import './landing.css';

const races = [
  { km: 5, title: '5 kilometara', short: '5 km', goal: 1500 },
  { km: 10, title: '10 kilometara', short: '10 km', goal: 3000 },
  { km: 21.0975, title: 'polumaraton', short: 'Polumaraton', goal: 6600 },
  { km: 42.195, title: 'maraton', short: 'Maraton', goal: 14400 },
] as const;

function parseGoal(value: string) {
  const match = /^(\d{1,2}):([0-5]\d):([0-5]\d)$/.exec(value.trim());
  if (!match) return 0;
  const [, h, m, s] = match;
  const total = Number(h) * 3600 + Number(m) * 60 + Number(s);
  return total < 86400 ? total : 0;
}

function goalText(seconds: number) {
  return new Date(seconds * 1000).toISOString().slice(11, 19);
}

export function Landing({ signedIn }: { signedIn: boolean }) {
  const [index, setIndex] = useState(3);
  const race = races[index];
  const [goal, setGoal] = useState(goalText(race.goal));
  const total = parseGoal(goal);
  const result = total ? calculatePace(race.km, total, race.km <= 10 ? 1 : 5) : undefined;
  const paceLink = '/tempo?' + new URLSearchParams({ distanca: String(race.km), cilj: String(total) });
  const planLink = '/novi-plan?trka=' + race.km;
  const distance = race.km.toLocaleString('sr-Latn-RS', { maximumFractionDigits: 4 });

  function selectRace(choice: number) {
    setIndex(choice);
    setGoal(goalText(races[choice].goal));
  }

  return <div className="race-home">
    <section className="race-cover" aria-labelledby="cover-title">
      <picture className="cover-photo"><source media="(max-width: 620px)" srcSet="/start-mobile.webp" />
        <img src="/start-road.webp" width={1920} height={800} fetchPriority="high" alt="" /></picture>
      <div className="page-width cover-inner">
        <div className="cover-copy">
          <h1 id="cover-title" className={index === 2 ? 'long-race' : ''}>Priprema za <strong key={index}>{race.title}<i>.</i></strong></h1>
          <p>Od prvog treninga do ciljne linije. Sastavi plan prema svojoj formi i vremenu koje imaš za trčanje.</p>
          <div className="cover-actions"><a className="action-primary" href={planLink}>Napravi plan treninga <ArrowRight size={19} aria-hidden="true" /></a>
            <a className="cover-secondary" href={signedIn ? '/dashboard' : '#kartica'}>{signedIn ? 'Otvori pregled' : 'Izračunaj tempo'} <ArrowDown size={16} aria-hidden="true" /></a></div>
        </div>
      </div>
    </section>
    <div className="race-selector"><div className="page-width selector-inner">
      <div className="selector-label"><Flag size={18} aria-hidden="true" /><span>Izaberi trku</span></div>
      <div className="race-options" role="group" aria-label="Izaberi trku">
        {races.map((option, i) => <button key={option.km} type="button" aria-pressed={index === i} onClick={() => selectRace(i)}>
          {option.short}<span className="choice-mark" aria-hidden="true">{index === i && <Check size={13} />}</span>
        </button>)}
      </div>
    </div></div>
    <section id="kartica" className="page-width goal-section" aria-labelledby="goal-title">
      <div className="goal-form">
        <h2 id="goal-title">Kartica za <em>dan trke.</em></h2>
        <p>Unesi ciljno vreme za {distance} km. Pogledaj tempo po kilometru i ponesi međuvremena na trku.</p>
        <label htmlFor="target-time">Ciljno vreme <span>(sati:minuti:sekunde)</span></label>
        <div className="goal-input"><Timer size={21} aria-hidden="true" /><input id="target-time" value={goal} maxLength={8}
          aria-invalid={!result} aria-describedby={!result ? 'goal-error' : undefined} onChange={event => setGoal(event.target.value)} /></div>
        {!result && <p id="goal-error" className="goal-error">Unesi vreme u obliku 04:00:00, od jedne sekunde do 23:59:59.</p>}
        {result && <a className="ink-link" href={paceLink}>Otvori sva međuvremena <ArrowUpRight size={18} aria-hidden="true" /></a>}
      </div>
      <div className="race-ticket" aria-live="polite">
        <div className="ticket-head"><span><Flag size={17} aria-hidden="true" />{race.short}</span><span>{distance} km</span></div>
        <div className="ticket-main"><span>Prosečan tempo</span><strong>{result ? formatTime(result.pace, false) : '–'}<small>min/km</small></strong></div>
        <div className="ticket-course" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        <dl className="ticket-times"><div><dt>Start</dt><dd>0:00</dd></div><div><dt>Polovina</dt><dd>{total ? formatTime(total / 2) : '–'}</dd></div><div><dt>Cilj</dt><dd>{total ? formatTime(total) : '–'}</dd></div></dl>
      </div>
    </section>
    <section className="workbench"><div className="page-width workbench-inner">
      <h2>Između <em>dve trke.</em></h2>
      <div className="tool-links">
        <a href="/dashboard"><CalendarDays aria-hidden="true" /><div><h3>Dnevnik treninga</h3><p>Današnji zadatak, sedam dana kilometraže i prognoza za trčanje.</p></div><ArrowUpRight aria-hidden="true" /></a>
        <a href="/moj-plan"><Route aria-hidden="true" /><div><h3>Nedeljni raspored</h3><p>Otvori trening i upiši stvarnu distancu i vreme.</p></div><ArrowUpRight aria-hidden="true" /></a>
      </div>
    </div></section>
  </div>;
}
