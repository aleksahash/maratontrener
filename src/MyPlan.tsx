import { useEffect, useState } from 'react';
import type { Plan, PlanSummary, Training } from '../shared/contracts.js';
import { RACES, daysBetween, formatDate, today } from '../shared/logic.js';
import { ApiError, api, getPlan, km, listPlans, message, planLink, planUrl } from './api.js';
import { ActivityEditor, type Editor } from './ActivityEditor.js';

function Schedule({ plan, current, edit }: { plan: Plan; current: string; edit: (item: Training) => void }) {
  const groups = Map.groupBy(plan.treninzi, item => item.nedelja);
  const currentWeek = Math.max(1, 1 + Math.floor(daysBetween(plan.pocetak, current) / 7));
  const initialWeek = groups.has(currentWeek) ? currentWeek : groups.keys().next().value;
  return <div className="schedule"><h2>Raspored treninga</h2>
    {Array.from(groups, ([week, rows]) => <details key={week} open={week === initialWeek}>
      <summary>Nedelja {week} · {rows.filter(item => item.zavrsen).length}/{rows.length} evidentirano</summary>
      {rows.map(item => <div key={item.id} className={'session' + (item.datum === current ? ' today' : '')}>
        <div><strong>{item.tip}</strong>
          <p className="small">{formatDate(item.datum)}{item.plan_km > 0 && ` · Plan ${km(item.plan_km)} km / ${item.trajanje} min`}</p>
          {item.tip === 'Dugo trčanje' && item.ciljni_tempo !== null && item.ciljni_tempo > 0 &&
            <p className="small">Ciljni tempo · {Math.floor(item.ciljni_tempo / 60)}:{String(item.ciljni_tempo % 60).padStart(2, '0')} min/km</p>}
          {Boolean(item.zavrsen) && <p className="small done">Evidentirano · {item.opcija === 'cucnjevi' ? 'Čučnjevi' : km(item.stvarno_km) + ' km'} / {km(item.stvarno_min)} min</p>}
        </div>
        {item.datum <= current && <button className="button secondary" onClick={() => edit(item)}>{item.zavrsen ? 'Uredi zapis' : 'Unesi rezultat'}</button>}
      </div>)}
    </details>)}
  </div>;
}

export function MyPlan({ openAccount }: { openAccount: () => void }) {
  const [data, setData] = useState<{ plans: PlanSummary[]; plan?: Plan } | null>(null);
  const [failure, setFailure] = useState<{ text: string; login: boolean } | null>(null);
  const [version, setVersion] = useState(0);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleting, setDeleting] = useState(false);
  const current = today();
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const plans = await listPlans();
        const requested = new URLSearchParams(location.search).get('id');
        const selected = plans.find(item => String(item.id) === requested)
          ?? plans.find(item => item.datum_trke >= current) ?? plans[0];
        const plan = selected ? await getPlan(selected.id) : undefined;
        if (active) setData({ plans, plan });
      } catch (error) {
        if (active) setFailure({ text: message(error), login: error instanceof ApiError && error.status === 401 });
      }
    }
    void load();
    return () => { active = false; };
  }, [current, version]);

  function refresh() {
    setEditor(null);
    setData(null);
    setFailure(null);
    setVersion(value => value + 1);
  }
  async function remove(id: number) {
    if (!confirm('Obrisati plan i sve njegove treninge?')) return;
    setDeleting(true);
    try {
      await api(planUrl(id), 'DELETE');
      location.assign('/moj-plan');
    } catch (error) {
      alert(message(error));
      setDeleting(false);
    }
  }
  const plan = data?.plan;
  const logged = plan?.treninzi.filter(item => item.zavrsen) ?? [];
  const total = plan?.treninzi.filter(item => item.plan_km).length ?? 0;
  const done = logged.filter(item => item.plan_km).length;
  const distance = logged.reduce((sum, item) => sum + (item.stvarno_km ?? 0), 0);

  return <>
    <section className="heading"><h1>Moj plan</h1><p>Pregledaj nedeljni raspored i zabeleži završene treninge.</p></section>
    {failure ? <div id="plan-status" role="status">{failure.text}{' '}
      {failure.login ? <button className="button" onClick={openAccount}>Prijava</button> : <button className="button" onClick={refresh}>Pokušaj ponovo</button>}
    </div> : !data ? <p id="plan-status" role="status">Provera plana…</p> : !plan ?
      <div id="plan-status" role="status"><p>Još nemaš sačuvan plan.</p><a className="button" href="/novi-plan">Napravi novi plan</a></div> :
      <section id="plan-content">
        <article className="panel plan-summary">
          <select aria-label="Izaberi sačuvani plan" value={plan.id} onChange={event => location.assign(planLink(Number(event.target.value)))}>
            {data.plans.map(item => <option key={item.id} value={item.id}>{item.ime} · {RACES[item.distanca].label}</option>)}
          </select>
          <h2>{RACES[plan.distanca].label}</h2>
          <p>Trka {formatDate(plan.datum_trke)} · Beograd · {plan.dana_nedeljno} dana nedeljno</p>
          <p className="small">Tempo na dužim treninzima je okviran. Ako tempo više nije lagan i ne možeš da razgovaraš dok trčiš, uspori.</p>
          <div className="stats">
            <div><strong>{done}/{total}</strong>Završeni treninzi</div>
            <div><strong>{km(distance)} km</strong>Pređena kilometraža</div>
            <div><strong>{logged.length * 10} XP</strong>Poeni aktivnosti</div>
          </div>
          <progress max={total || 1} value={done} aria-label="Završeni treninzi" />
          <p className="small">{logged.length >= 10 ? 'Značka · 10 evidentiranih aktivnosti' : logged.length ? 'Značka · Prva aktivnost' : 'Osvoji 10 XP po evidentiranoj aktivnosti.'}</p>
          <div className="actions">
            {current >= plan.pocetak && current <= plan.datum_trke && !plan.treninzi.some(item => item.datum === current) &&
              <button className="button" onClick={() => setEditor('extra')}>Zabeleži današnju aktivnost</button>}
            <button className="button secondary" onClick={() => setEditor('name')}>Uredi ime plana</button>
            <button className="button secondary danger" disabled={deleting} onClick={() => void remove(plan.id)}>Obriši plan</button>
          </div>
        </article>
        <Schedule plan={plan} current={current} edit={setEditor} />
        {editor !== null && <ActivityEditor plan={plan} editor={editor} close={() => setEditor(null)} saved={refresh} />}
      </section>}
  </>;
}
