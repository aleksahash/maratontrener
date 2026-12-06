import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, LogIn } from 'lucide-react';
import { RACES, formatDate, today } from '../shared/logic.js';
import type { Plan } from '../shared/contracts.js';
import { ApiError, getPlan, km, listPlans, message, planLink } from './api.js';
import { Weather } from './Weather.js';
import './home.css';

type TrainingState =
  | { kind: 'status'; text: string }
  | { kind: 'guest' }
  | { kind: 'plan'; plan: Plan };

function TrainingToday({ plan }: { plan: Plan }) {
  const date = today();
  const session = plan.treninzi.find(item => item.datum === date);
  const heading = session?.tip ?? (plan.datum_trke === date ? 'Dan trke' : 'Dan za odmor');
  const scheduled = plan.treninzi.filter(item => item.plan_km);
  const completed = scheduled.filter(item => item.zavrsen).length;
  const next = scheduled.find(item => item.datum > date);
  let detail = RACES[plan.distanca].label + ' · ' + formatDate(plan.datum_trke);
  if (session) detail = km(session.plan_km) + ' km · oko ' + session.trajanje + ' min';
  if (session?.zavrsen) detail = session.opcija === 'cucnjevi' ? 'Evidentirani su čučnjevi.' : 'Aktivnost je evidentirana.';
  return <>
    <h3>{heading}</h3><p>{detail}</p>
    <progress max={scheduled.length || 1} value={completed} aria-label="Napredak plana" />
    <p className="small">{completed} od {scheduled.length} završenih treninga</p>
    {next && <p className="next-training">Sledeći trening <strong>{next.tip}</strong> · {formatDate(next.datum)}</p>}
  </>;
}

export function Home({ openAccount }: { openAccount: () => void }) {
  const [state, setState] = useState<TrainingState>({ kind: 'status', text: 'Provera plana…' });
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const plans = await listPlans();
        const current = plans.find(plan => plan.datum_trke >= today());
        if (current) {
          const plan = await getPlan(current.id);
          if (active) setState({ kind: 'plan', plan });
        } else if (active) {
          setState({ kind: 'status', text: plans.length
            ? 'Tvoji planovi su završeni. Dodaj plan za sledeću trku.'
            : 'Još nemaš plan. Napravi ga da vidiš šta je na rasporedu danas.' });
        }
      } catch (error) {
        if (active) setState(error instanceof ApiError && error.status === 401
          ? { kind: 'guest' } : { kind: 'status', text: message(error) });
      }
    }
    void load();
    return () => { active = false; };
  }, []);
  const plan = state.kind === 'plan' ? state.plan : undefined;
  return <div className="home-page">
    <section className="home-cover">
      <img className="home-cover-image" src="/runner.webp" width={1440} height={960} alt="" fetchPriority="high" />
      <div className="home-cover-copy">
        <h1>Plan treninga za <em>tvoju sledeću trku</em></h1>
        <p>Od 5 km do maratona. Izaberi distancu i dane kada možeš da treniraš.</p>
        <a className="button home-cta" id="hero-action" href={plan ? planLink(plan.id) : '/novi-plan'}>
          {plan ? 'Otvori moj plan' : 'Napravi plan treninga'} <ArrowRight size={19} aria-hidden="true" />
        </a>
      </div>
    </section>
    <section className="home-overview" aria-label="Pregled treninga i prognoze">
      <article className="home-training">
        <div className="home-section-title"><CalendarDays aria-hidden="true" /><h2>Današnji trening</h2></div>
        <time className="home-date" dateTime={today()}>{new Intl.DateTimeFormat('sr-Latn-RS', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Belgrade' }).format()}</time>
        <div id="today-training" aria-live="polite">
          {state.kind === 'plan' && <TrainingToday plan={state.plan} />}
          {state.kind === 'status' && <p>{state.text}</p>}
          {state.kind === 'guest' && <><p>Prijavi se da vidiš svoj plan.</p>
            <button type="button" className="home-login" onClick={openAccount}>Prijava <LogIn size={16} aria-hidden="true" /></button>
          </>}
        </div>
      </article>
      <Weather raceDate={plan?.datum_trke} />
    </section>
  </div>;
}
