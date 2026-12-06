import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, Plus, Timer, TrendingUp } from 'lucide-react';
import { daysBetween, formatDate, today } from '../shared/logic.js';
import type { Plan } from '../shared/contracts.js';
import { ApiError, getPlan, km, listPlans, message, planLink } from './api.js';
import { Weather } from './Weather.js';
import './home.css';

type DashboardState = { loading: true } | { loading: false; plan?: Plan; error?: string; guest?: boolean };

export function Dashboard({ name }: { name: string | null }) {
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
  const recent = plan?.treninzi.filter(item => {
    const age = daysBetween(item.datum, current);
    return age >= 0 && age < 7;
  }) ?? [];
  const planned = recent.reduce((sum, item) => sum + item.plan_km, 0);
  const actual = recent.reduce((sum, item) => sum + (item.zavrsen ? item.stvarno_km ?? 0 : 0), 0);
  const missed = recent.filter(item => item.datum < current && item.plan_km && !item.zavrsen).length;
  const scheduled = plan?.treninzi.filter(item => item.plan_km > 0) ?? [];
  const finished = scheduled.filter(item => item.zavrsen).length;

  return <div className="dashboard">
    <section className="heading split wrap"><div><h1>Pregled treninga</h1>
      <p>{name ? `Zdravo, ${name}.` : 'Tvoj raspored i kilometraža na jednom mestu.'} <time dateTime={current}>{formatDate(current)}</time></p></div>
      <a className="button secondary" href="/novi-plan"><Plus size={18} aria-hidden="true" /> Novi plan</a>
    </section>
    {state.loading ? <p role="status">Učitavanje pregleda…</p> : state.error ?
      <div className="panel" role="status"><p>{state.error}</p><button className="button secondary" onClick={() => { setState({ loading: true }); setRetry(value => value + 1); }}>Pokušaj ponovo</button></div> : state.guest ?
      <section className="panel empty-state"><h2>Prijavi se za pregled treninga</h2><p>Prijavom dobijaš pristup svojim planovima i evidenciji.</p><a className="button" href="/prijava">Prijavi se</a></section> :
      <div className="dashboard-grid">
        <section className="training-focus" aria-labelledby="today-title">
          <div className="icon-heading"><CalendarDays aria-hidden="true" /><h2 id="today-title">Danas na rasporedu</h2></div>
          {plan ? <><strong className="focus-title">{todaySession?.tip ?? (plan.datum_trke === current ? 'Dan trke' : 'Dan za odmor')}</strong>
            <p>{todaySession?.zavrsen ? 'Aktivnost je evidentirana.' : todaySession ? `${km(todaySession.plan_km)} km · oko ${todaySession.trajanje} min` : nextSession ? `Sledeći trening je ${formatDate(nextSession.datum)}.` : `Trka je ${formatDate(plan.datum_trke)}.`}</p>
            <a className="button" href={planLink(plan.id)}>Otvori raspored <ArrowRight size={17} aria-hidden="true" /></a>
            <div className="dashboard-progress"><progress value={finished} max={scheduled.length || 1} aria-label="Napredak plana" />
              <p className="small">{finished} od {scheduled.length} planiranih treninga evidentirano</p></div></> :
            <><strong className="focus-title">Nema aktivnog plana</strong><p>Izaberi trku da dobiješ raspored priprema.</p><a className="button" href="/novi-plan">Napravi plan</a></>}
        </section>
        {plan && <section className="panel recent-load">
          <div className="icon-heading"><TrendingUp aria-hidden="true" /><h2>Poslednjih 7 dana</h2></div>
          <dl><div><dt>Planirano</dt><dd>{km(planned)} km</dd></div><div><dt>Istrčano</dt><dd>{km(actual)} km</dd></div><div><dt>Propušteno</dt><dd>{missed}</dd></div></dl>
          {missed > 0 && <p className="small">Preskočene treninge možeš da proveriš u rasporedu. Zabeleži rezultat ako si ih završio.</p>}
        </section>}
        <Weather raceDate={plan?.datum_trke} />
        <section className="panel dashboard-pace"><div className="icon-heading"><Timer aria-hidden="true" /><h2>Tempo za trku</h2></div>
          <p>Izračunaj prolaze kroz deonice na osnovu ciljnog vremena.</p><a className="text-action" href="/tempo">Otvori kalkulator <ArrowRight size={17} aria-hidden="true" /></a></section>
      </div>}
  </div>;
}
