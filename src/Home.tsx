import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, FileText, Plus, Route } from 'lucide-react';
import { RACES, daysBetween, formatDate, today } from '../shared/logic.js';
import type { Plan } from '../shared/contracts.js';
import { ApiError, getPlan, km, listPlans, message, planLink } from './api.js';
import { Weather } from './Weather.js';
import './home.css';

type State = { kind: 'loading' } | { kind: 'empty' } | { kind: 'plan'; plan: Plan } | { kind: 'error'; text: string };

export function Home({ name, openAccount }: { name: string | null; openAccount: () => void }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const plans = await listPlans();
        const current = plans.find(plan => plan.datum_trke >= today()) ?? plans[0];
        const plan = current ? await getPlan(current.id) : undefined;
        if (active) setState(plan ? { kind: 'plan', plan } : { kind: 'empty' });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) { openAccount(); return; }
        if (active) setState({ kind: 'error', text: message(error) });
      }
    }
    void load();
    return () => { active = false; };
  }, [openAccount]);

  const plan = state.kind === 'plan' ? state.plan : undefined;
  const date = today();
  const session = plan?.treninzi.find(item => item.datum === date);
  const next = plan?.treninzi.find(item => item.datum > date && item.plan_km > 0);
  const scheduled = plan?.treninzi.filter(item => item.plan_km > 0) ?? [];
  const completed = scheduled.filter(item => item.zavrsen).length;
  const raceDays = plan ? Math.max(0, daysBetween(date, plan.datum_trke)) : 0;

  return <div className="dashboard">
    <div className="dashboard-head"><div><h1>{name ? `Zdravo, ${name}.` : 'Tvoj trening, na jednom mestu.'}</h1><p>Vidi šta te čeka danas i nastavi svojim tempom.</p></div><a className="button secondary" href="/novi-plan"><Plus size={18} /> Novi plan</a></div>
    {state.kind === 'loading' && <p role="status">Učitavanje tvog plana…</p>}
    {state.kind === 'error' && <p role="alert">{state.text}</p>}
    {state.kind === 'empty' && <section className="dashboard-empty"><Route size={38} aria-hidden="true" /><h2>Spreman za prvi plan?</h2><p>Izaberi trku i dane kada želiš da treniraš. Raspored će te čekati ovde.</p><a className="button" href="/novi-plan">Napravi plan <ArrowRight size={18} /></a></section>}
    {plan && <>
      <section className="dashboard-focus" aria-label="Aktivni plan">
        <div className="focus-main"><p className="focus-label">Današnji ritam · {formatDate(date)}</p><h2>{session?.tip ?? (plan.datum_trke === date ? 'Dan trke' : 'Dan za odmor')}</h2><p>{session ? session.zavrsen ? 'Aktivnost je evidentirana.' : `${km(session.plan_km)} km · oko ${session.trajanje} min` : 'Odmor je deo dobrog plana. Sledeći trening je već u rasporedu.'}</p><a href={planLink(plan.id)} className="focus-link">Otvori raspored <ArrowRight size={18} /></a></div>
        <div className="focus-race"><span>Do trke</span><strong>{raceDays}</strong><span>dana · {RACES[plan.distanca].label}</span></div>
      </section>
      <div className="dashboard-grid">
        <section className="dashboard-progress"><div className="dashboard-section-title"><Route aria-hidden="true" /><h2>Napredak plana</h2></div><div className="progress-number"><strong>{completed}</strong><span>/ {scheduled.length} treninga</span></div><progress max={scheduled.length || 1} value={completed} aria-label="Napredak plana" /><p>{next ? `Sledeće: ${next.tip} · ${formatDate(next.datum)}` : 'Svi zakazani treninzi su iza tebe.'}</p><a href={planLink(plan.id)}>Pregledaj plan <ArrowRight size={16} /></a></section>
        <Weather raceDate={plan.datum_trke} />
      </div>
    </>}
    <section className="dashboard-links" aria-label="Brze prečice"><a href="/moj-plan"><CalendarDays aria-hidden="true" /><span><strong>Moj plan</strong><small>Raspored i rezultati</small></span><ArrowRight size={18} /></a><a href="/dokumenti"><FileText aria-hidden="true" /><span><strong>Dokumenti</strong><small>Markdown, DOCX i PDF</small></span><ArrowRight size={18} /></a></section>
  </div>;
}
