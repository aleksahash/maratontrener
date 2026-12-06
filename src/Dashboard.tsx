import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Flag, Plus, Timer } from 'lucide-react';
import { addDays, DAYS, daysBetween, formatDate, RACES, today, weekday } from '../shared/logic.js';
import type { Plan, Training } from '../shared/contracts.js';
import { ApiError, getPlan, km, listPlans, message, planLink } from './api.js';
import { Weather } from './Weather.js';
import './training.css';

type DashboardState = { loading: true } | { loading: false; plan?: Plan; error?: string; guest?: boolean };

function workoutLink(plan: Plan, item?: Training) {
  return planLink(plan.id) + (item ? '&trening=' + item.id + '#trening-' + item.id : '');
}

function Mileage({ current, sessions }: { current: string; sessions: Training[] }) {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(current, index - 6);
    const rows = sessions.filter(item => item.datum === date);
    return {
      date,
      planned: rows.reduce((sum, item) => sum + item.plan_km, 0),
      actual: rows.reduce((sum, item) => sum + (item.zavrsen ? item.stvarno_km ?? 0 : 0), 0),
      unlogged: rows.filter(item => item.datum < current && item.plan_km > 0 && !item.zavrsen).length,
    };
  });
  const maximum = Math.max(1, ...days.flatMap(day => [day.planned, day.actual]));
  const planned = days.reduce((sum, day) => sum + day.planned, 0);
  const actual = days.reduce((sum, day) => sum + day.actual, 0);
  const unlogged = days.reduce((sum, day) => sum + day.unlogged, 0);

  return <section className="course-mileage" aria-labelledby="mileage-title">
    <h2 id="mileage-title">Poslednjih 7 dana</h2>
    <dl className="course-totals">
      <div><dt>Planirano</dt><dd>{km(planned)} km</dd></div>
      <div><dt>Istrčano</dt><dd>{km(actual)} km</dd></div>
      <div><dt>Bez zapisa</dt><dd>{unlogged}</dd></div>
    </dl>
    <ol className="mileage-graph" aria-label="Planirana i istrčana kilometraža po danu">
      {days.map(day => <li key={day.date} className={day.date === current ? 'current' : undefined}>
        <div className="mileage-track" aria-hidden="true">
          <span style={{ height: (day.planned / maximum * 100) + '%' }}></span>
          <span style={{ height: (day.actual / maximum * 100) + '%' }}></span>
        </div>
        <time dateTime={day.date}><span className="visually-hidden">{DAYS[weekday(day.date)]}, </span>{formatDate(day.date)}</time>
        <span className="visually-hidden">. Planirano {km(day.planned)} km. Istrčano {km(day.actual)} km.</span>
      </li>)}
    </ol>
    <div className="mileage-legend" aria-hidden="true"><span>Planirano</span><span>Istrčano</span></div>
  </section>;
}

function Agenda({ plan, current }: { plan: Plan; current: string }) {
  const week = Math.max(0, Math.floor(daysBetween(plan.pocetak, current) / 7));
  const first = addDays(plan.pocetak, week * 7);
  const dates = Array.from({ length: 7 }, (_, index) => addDays(first, index)).filter(day => day <= plan.datum_trke);

  return <section className="course-week" aria-labelledby="agenda-title">
    <h2 id="agenda-title">Ova nedelja plana</h2>
    <ol className="course-agenda">
      {dates.map(date => {
        const session = plan.treninzi.find(item => item.datum === date);
        const label = date === plan.datum_trke ? 'Dan trke' : session?.tip ?? 'Odmor';
        return <li key={date} className={date === current ? 'current' : undefined}>
          <time dateTime={date} aria-current={date === current ? 'date' : undefined}>{DAYS[weekday(date)]} · {formatDate(date)}</time>
          {session ? <a href={workoutLink(plan, session)}>{label} <ArrowUpRight size={16} aria-hidden="true" /></a> : <span>{label}</span>}
          {session && <span className="agenda-distance">{session.zavrsen ? 'Završeno' : session.plan_km > 0 ? km(session.plan_km) + ' km' : ''}</span>}
        </li>;
      })}
    </ol>
  </section>;
}

export function Dashboard({ name }: { name: string }) {
  const [state, setState] = useState<DashboardState>({ loading: true });
  const [retry, setRetry] = useState(0);
  const current = today();

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const plans = await listPlans();
        const next = plans.filter(plan => plan.datum_trke >= current).sort((a, b) => a.datum_trke.localeCompare(b.datum_trke))[0];
        const plan = next && await getPlan(next.id);
        if (active) setState({ loading: false, plan });
      } catch (error) {
        if (active) setState(error instanceof ApiError && error.status === 401
          ? { loading: false, guest: true } : { loading: false, error: message(error) });
      }
    }
    void load();
    return () => { active = false; };
  }, [current, name, retry]);

  const plan = state.loading ? undefined : state.plan;
  const todaySession = plan?.treninzi.find(item => item.datum === current);
  const nextSession = plan?.treninzi.find(item => item.datum > current && item.plan_km > 0);
  const scheduled = plan?.treninzi.filter(item => item.plan_km > 0) ?? [];
  const finished = scheduled.filter(item => item.zavrsen).length;
  const remaining = plan ? daysBetween(current, plan.datum_trke) : 0;

  return <div className="course-workspace">
    <header className="course-top">
      <div><h1>Pregled treninga</h1><p>Zdravo, {name}. <time dateTime={current}>{formatDate(current)}</time></p></div>
      <a className="button secondary" href="/novi-plan"><Plus size={18} aria-hidden="true" /> Novi plan</a>
    </header>
    {state.loading ? <p role="status">Učitavanje pregleda…</p> : state.error ?
      <div className="course-paper course-inset course-empty"><p role="status">{state.error}</p><button className="button" onClick={() => { setState({ loading: true }); setRetry(value => value + 1); }}>Pokušaj ponovo</button></div> : state.guest ?
      <section className="course-paper course-inset course-empty"><h2>Prijavi se za pregled treninga</h2><p>Prijavom dobijaš pristup svojim planovima i evidenciji.</p><a className="button" href="/prijava?povratak=%2Fdashboard">Prijavi se</a></section> :
      <>
        {plan ? <div className="course-paper course-dashboard">
          <section className="course-focus" aria-labelledby="today-title">
            <div className="course-current">
              <h2 id="today-title">Danas na rasporedu</h2>
              <p className="course-session-name">{todaySession?.tip ?? (remaining ? 'Dan za odmor' : 'Dan trke')}</p>
              <p>{todaySession?.zavrsen ? 'Aktivnost je evidentirana.' : todaySession
                ? (todaySession.plan_km > 0 ? km(todaySession.plan_km) + ' km · oko ' + todaySession.trajanje + ' min' : 'Dodatna aktivnost')
                : nextSession ? 'Sledeći trening ' + formatDate(nextSession.datum) : 'Trka ' + formatDate(plan.datum_trke)}</p>
              <a className="button" href={workoutLink(plan, todaySession ?? nextSession)}>Otvori raspored <ArrowRight size={17} aria-hidden="true" /></a>
            </div>
            <div className="course-race">
              <div className="course-race-meta"><Flag size={20} aria-hidden="true" /><span>{RACES[plan.distanca].label}</span><time dateTime={plan.datum_trke}>{formatDate(plan.datum_trke)}</time></div>
              {remaining > 0 ? <p><strong>{remaining}</strong> dana do trke</p> : <p>Trka je danas</p>}
              <progress value={finished} max={scheduled.length || 1} aria-label="Napredak plana" />
              <p className="course-detail">{finished} od {scheduled.length} planiranih treninga evidentirano</p>
            </div>
          </section>
          <Agenda plan={plan} current={current} />
          <Mileage sessions={plan.treninzi} current={current} />
        </div> : <section className="course-paper course-inset course-empty">
          <h2>Nema aktivnog plana</h2><p>Izaberi datum i distancu trke da dobiješ raspored priprema.</p><a className="button" href="/novi-plan">Napravi plan</a>
        </section>}
        <div className="course-support">
          <Weather raceDate={plan?.datum_trke} />
          <section className="course-pace"><Timer aria-hidden="true" /><div><h2>Tempo za trku</h2>
            <p>Izračunaj prolaze kroz deonice na osnovu ciljnog vremena.</p>
            <a className="text-action" href="/tempo">Otvori kalkulator <ArrowRight size={17} aria-hidden="true" /></a></div>
          </section>
        </div>
      </>}
  </div>;
}
